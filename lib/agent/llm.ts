/**
 * Provider adapter.
 *
 * The planner is the only LLM call in the cycle, so it is worth keeping behind
 * one interface: swapping model or vendor should be an env change, not a code
 * change. Azure AI Foundry, OpenAI and Anthropic all speak close enough to the
 * same shape that a thin adapter covers it.
 */

export interface ToolSpec {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface PlannerDecision {
  /** What the model said it was doing and why. Shown verbatim in the console. */
  reasoning: string;
  tool: string | null;
  args: Record<string, unknown>;
  usage?: { prompt: number; completion: number };
}

const PROVIDER = process.env.LLM_PROVIDER ?? 'azure-ai';
const MODEL = process.env.LLM_MODEL ?? 'Kimi-K2.5';
const ENDPOINT = process.env.LLM_ENDPOINT ?? '';
const API_KEY = process.env.LLM_API_KEY ?? '';
const API_VERSION = process.env.LLM_API_VERSION ?? '2024-05-01-preview';

export function llmConfigured(): boolean {
  return Boolean(API_KEY && (PROVIDER !== 'azure-ai' || ENDPOINT));
}

export function llmDescribe(): string {
  return `${PROVIDER} · ${MODEL}`;
}

/** Our neutral schema → OpenAI/Azure function-calling shape. */
function toOpenAITools(tools: ToolSpec[]) {
  return tools.map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema,
    },
  }));
}

function chatUrl(): string {
  if (PROVIDER === 'azure-ai') {
    return `${ENDPOINT.replace(/\/$/, '')}/models/chat/completions?api-version=${API_VERSION}`;
  }
  if (PROVIDER === 'openai') return 'https://api.openai.com/v1/chat/completions';
  return `${ENDPOINT.replace(/\/$/, '')}/chat/completions`;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (PROVIDER === 'azure-ai') h['api-key'] = API_KEY;
  else h['Authorization'] = `Bearer ${API_KEY}`;
  return h;
}

/** Transient network failures and 429s are common enough on a hosted endpoint
 *  that a cycle should not be lost to one. Three attempts, backing off. */
/**
 * In-process concurrency gate.
 *
 * The endpoint caps concurrent requests and answers 429 — sometimes dressed as
 * a 400 — when the cap is reached. A shakedown saturated it and produced a
 * string of failures that looked like a model problem and was not. Queue here
 * rather than discover the ceiling in front of judges.
 */
const MAX_INFLIGHT = 4;

// A serverless function is killed at 60s on Vercel Hobby. Three attempts at up
// to 35s each cannot fit inside that, so the retry budget is sized to the
// deadline rather than to optimism.
const MAX_RETRIES = 1;
let inflight = 0;
const waiting: (() => void)[] = [];

async function acquire(): Promise<void> {
  if (inflight < MAX_INFLIGHT) { inflight += 1; return; }
  await new Promise<void>((resolve) => waiting.push(resolve));
  inflight += 1;
}

function release(): void {
  inflight -= 1;
  waiting.shift()?.();
}

async function post(body: unknown, attempt = 0): Promise<any> {
  await acquire();
  try {
    return await postInner(body, attempt);
  } finally {
    release();
  }
}

async function postInner(body: unknown, attempt = 0): Promise<any> {
  try {
    const res = await fetch(chatUrl(), {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(35_000),
    });
    // 429 and 5xx are obviously worth retrying. 400 is included deliberately:
    // a shakedown produced one on a payload that then succeeded unchanged, so
    // the endpoint returns it transiently. A genuine 400 fails again and stops.
    // A 400 carrying a completion is a content-filter rejection, not a
    // transport failure — retrying the identical payload cannot help.
    if (res.status === 400) {
      const text = await res.clone().text();
      if (text.includes('content_filter')) {
        const err = new Error(`content_filter: ${text.slice(0, 200)}`);
        (err as Error & { contentFiltered?: boolean }).contentFiltered = true;
        throw err;
      }
    }
    if (res.status === 429 || res.status >= 500 || res.status === 400) {
      if (attempt < MAX_RETRIES) {
        // Back off harder on a concurrency rejection than on a network blip.
        const wait = (res.status === 429 ? 2500 : 1200) * (attempt + 1);
        await new Promise((r) => setTimeout(r, wait));
        return postInner(body, attempt + 1);
      }
    }
    if (!res.ok) throw new Error(`LLM ${res.status}: ${(await res.text()).slice(0, 1200)}`);
    return res.json();
  } catch (e) {
    if (attempt < MAX_RETRIES) {
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
      return postInner(body, attempt + 1);
    }
    throw e;
  }
}

/**
 * Ask the planner for ONE tool call.
 *
 * `tool_choice: required` matters. Left free, a reasoning model will happily
 * narrate instead of acting, and a cycle that produces no action is a wasted
 * cycle against a tool budget.
 */
export async function callPlanner(args: {
  system: string;
  user: string;
  tools: ToolSpec[];
  maxTokens?: number;
  _retried?: boolean;
}): Promise<PlannerDecision> {
  const data = await post({
    model: MODEL,
    max_tokens: args.maxTokens ?? 1600,
    temperature: 0.3,
    messages: [
      { role: 'system', content: args.system },
      { role: 'user', content: args.user },
    ],
    tools: toOpenAITools(args.tools),
    tool_choice: 'required',
  });

  const choice = data.choices?.[0];
  const msg = choice?.message ?? {};

  // The endpoint runs a safety classifier over the prompt as well as the
  // response, and untrusted supplier text can trip it. Surface that distinctly
  // so the caller can retry with less context rather than losing the cycle.
  if (choice?.finish_reason === 'content_filter') {
    const err = new Error('content_filter');
    (err as Error & { contentFiltered?: boolean }).contentFiltered = true;
    throw err;
  }

  // K2.5 puts its thinking in `reasoning_content` and leaves `content` empty
  // when it goes straight to a tool call. Prefer the visible text, fall back to
  // the reasoning, and trim it to something a human will actually read.
  const raw: string = (msg.content?.trim() || msg.reasoning_content?.trim() || '');
  const reasoning = condense(raw);

  const call = msg.tool_calls?.[0];
  if (!call) {
    // A reasoning model will occasionally spend its whole budget thinking and
    // emit no call. One firmer retry is much cheaper than a wasted cycle.
    if (!args._retried) {
      return callPlanner({
        ...args,
        user: args.user + '\n\nYou MUST call exactly one tool now. Do not deliberate further.',
        maxTokens: 1200,
        _retried: true,
      } as typeof args);
    }
    return { reasoning, tool: null, args: {} };
  }

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(call.function.arguments || '{}');
  } catch {
    parsed = {};
  }

  return {
    reasoning,
    tool: call.function.name,
    args: parsed,
    usage: data.usage
      ? { prompt: data.usage.prompt_tokens, completion: data.usage.completion_tokens }
      : undefined,
  };
}

/** Plain completion — used by the simulated suppliers. */
export async function generateText(args: {
  system: string;
  user: string;
  maxTokens?: number;
}): Promise<string> {
  const data = await post({
    model: MODEL,
    max_tokens: args.maxTokens ?? 600,
    temperature: 0.8,
    messages: [
      { role: 'system', content: args.system },
      { role: 'user', content: args.user },
    ],
  });
  const msg = data.choices?.[0]?.message ?? {};
  return (msg.content?.trim() || '').replace(/^["']|["']$/g, '');
}

/**
 * Reasoning models think in long first-person drafts. The console needs two or
 * three sentences that read like an operator's note, so take the substantive
 * tail rather than the throat-clearing at the start.
 */
function condense(text: string, maxChars = 420): string {
  if (!text) return '';
  const cleaned = text
    .replace(/^(okay|ok|so|alright|let me|let's|first,?)\b[,.]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxChars) return cleaned;

  const sentences = cleaned.split(/(?<=[.!?])\s+/);
  let out = '';
  for (let i = sentences.length - 1; i >= 0 && out.length < maxChars; i -= 1) {
    const next = sentences[i] + (out ? ' ' + out : '');
    if (next.length > maxChars) break;
    out = next;
  }
  return out || cleaned.slice(0, maxChars) + '…';
}
