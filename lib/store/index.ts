import { createClient } from '@supabase/supabase-js';
import type { RunState } from '@/lib/types';

/**
 * Run state lives in one document per run — tens of records, read-modify-write
 * per tick. A relational schema plus migrations would cost hours and buy
 * nothing at this size.
 *
 * In dev, a module-level Map survives across requests. For deployment, set
 * KV_REST_API_URL / KV_REST_API_TOKEN and the Upstash-backed store takes over
 * with no call-site changes.
 */
export interface Store {
  get(id: string): Promise<RunState | null>;
  set(state: RunState): Promise<void>;
  list(): Promise<{ id: string; scenario: string; startedAt: string; status: string }[]>;
}

// Pinned to globalThis: Next.js hot-reloads modules on every edit in dev, and a
// plain module-level Map would take every in-flight run with it.
const g = globalThis as unknown as { __keelRuns?: Map<string, RunState> };
const memory: Map<string, RunState> = g.__keelRuns ?? (g.__keelRuns = new Map());

const memoryStore: Store = {
  async get(id) { return memory.get(id) ?? null; },
  async set(state) { memory.set(state.id, state); },
  async list() {
    return [...memory.values()]
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .map((r) => ({ id: r.id, scenario: r.scenario, startedAt: r.startedAt, status: r.status }));
  },
};

function redisStore(url: string, token: string): Store {
  const call = async (cmd: unknown[]) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd),
    });
    if (!res.ok) throw new Error(`KV ${res.status}: ${await res.text()}`);
    return (await res.json()).result;
  };
  return {
    async get(id) {
      const raw = await call(['GET', `keel:run:${id}`]);
      return raw ? (JSON.parse(raw as string) as RunState) : null;
    },
    async set(state) {
      await call(['SET', `keel:run:${state.id}`, JSON.stringify(state), 'EX', 60 * 60 * 12]);
      await call(['ZADD', 'keel:runs', Date.now(), state.id]);
    },
    async list() {
      const ids = (await call(['ZREVRANGE', 'keel:runs', 0, 30])) as string[];
      const out = [];
      for (const id of ids ?? []) {
        const r = await this.get(id);
        if (r) out.push({ id: r.id, scenario: r.scenario, startedAt: r.startedAt, status: r.status });
      }
      return out;
    },
  };
}

/**
 * Supabase-backed store.
 *
 * Same one-document-per-run shape as the others, so nothing above this file
 * changes. The scalar columns are written alongside the jsonb only so the run
 * list can be sorted without pulling every state blob back.
 */
function supabaseStore(url: string, key: string): Store {
  const db = createClient(url, key, { auth: { persistSession: false } });

  return {
    async get(id) {
      const { data, error } = await db.from('runs').select('state').eq('id', id).maybeSingle();
      if (error) throw new Error(`Supabase read failed: ${error.message}`);
      return (data?.state as RunState) ?? null;
    },

    async set(state) {
      const { error } = await db.from('runs').upsert({
        id: state.id,
        scenario: state.scenario,
        seed: state.seed,
        status: state.status,
        cycle: state.cycle,
        state,
      });
      if (error) throw new Error(`Supabase write failed: ${error.message}`);
    },

    async list() {
      const { data, error } = await db
        .from('runs')
        .select('id, scenario, status, created_at')
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw new Error(`Supabase list failed: ${error.message}`);
      return (data ?? []).map((r) => ({
        id: r.id as string,
        scenario: r.scenario as string,
        startedAt: r.created_at as string,
        status: r.status as string,
      }));
    },
  };
}

/**
 * Fall back to memory if Supabase is configured but unreachable.
 *
 * The usual cause is the migration not having been run yet. Taking the whole
 * app down for that is the wrong trade: warn once, keep working in memory, and
 * pick Supabase up as soon as it answers.
 */
function resilient(primary: Store, fallback: Store, label: string): Store {
  let degraded = false;

  const attempt = async <T>(work: () => Promise<T>, viaFallback: () => Promise<T>): Promise<T> => {
    if (degraded) return viaFallback();
    try {
      return await work();
    } catch (e) {
      degraded = true;
      console.warn(
        `[store] ${label} unavailable — falling back to in-memory runs. ` +
        `Runs will not survive a restart until this is fixed.\n        ${String(e).slice(0, 200)}`,
      );
      return viaFallback();
    }
  };

  return {
    get: (id) => attempt(() => primary.get(id), () => fallback.get(id)),
    set: (state) => attempt(() => primary.set(state), () => fallback.set(state)),
    list: () => attempt(() => primary.list(), () => fallback.list()),
  };
}

function pickStore(): Store {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) return resilient(supabaseStore(url, key), memoryStore, 'Supabase');
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    return redisStore(process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN);
  }
  return memoryStore;
}

export const store: Store = pickStore();

export function storeKind(): 'supabase' | 'redis' | 'memory' {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return 'supabase';
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) return 'redis';
  return 'memory';
}
