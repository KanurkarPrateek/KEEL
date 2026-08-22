import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import type { RunState } from '@/lib/types';
import { importWorkbook } from './spreadsheet';

/**
 * A live connection to the buyer's spreadsheet.
 *
 * Uploading a file is a one-off; a plant's workbook changes all day. Somebody
 * cycle-counts a bin and edits a cell. Somebody pulls a deadline forward. The
 * agent should notice that the same way it notices an email — as a signal, not
 * as something a person has to remember to re-upload.
 *
 * Two sources, both without authentication so the demo never stalls on OAuth:
 *   file — a path on disk, typically a workbook open in Excel on a shared drive
 *   url  — anything that serves .xlsx over HTTP, including a Google Sheet's
 *          /export?format=xlsx link once the sheet is shared by link
 */

export interface SheetConnection {
  kind: 'file' | 'url';
  /** The URL actually fetched — for Google Sheets this is the derived export link. */
  location: string;
  /** What the user pasted, shown back to them so it stays recognisable. */
  displayLocation?: string;
  connectedAt: string;
  lastCheckedAt: string | null;
  lastChangedAt: string | null;
  contentHash: string | null;
  checks: number;
  changes: number;
  lastError: string | null;
  /** Human-readable diff from the most recent change. */
  lastDiff: string[];
}

export function describeSource(c: SheetConnection): string {
  if (c.kind === 'file') return c.location.split('/').pop() ?? c.location;
  try { return new URL(c.location).hostname; } catch { return c.location; }
}

/**
 * Turn whatever a person pastes into something fetchable.
 *
 * Nobody copies an export URL. They copy the thing in the address bar, or the
 * link the Share dialog gives them, and those are HTML pages. Google will hand
 * back the same sheet as .xlsx from a predictable URL, so derive it rather than
 * asking the user to construct one.
 */
export function normaliseSheetUrl(input: string): { url: string; note: string | null } {
  const raw = input.trim();

  // Already an export link — leave it alone.
  if (/[?&](format|output)=(xlsx|csv)/i.test(raw)) return { url: raw, note: null };

  // Published to the web: /spreadsheets/d/e/{token}/pubhtml
  const published = raw.match(/docs\.google\.com\/spreadsheets\/d\/e\/([\w-]+)/);
  if (published) {
    return {
      url: `https://docs.google.com/spreadsheets/d/e/${published[1]}/pub?output=xlsx`,
      note: 'Recognised a published Google Sheet.',
    };
  }

  // The ordinary browser URL: /spreadsheets/d/{id}/edit#gid=0
  const normal = raw.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]{20,})/);
  if (normal) {
    return {
      url: `https://docs.google.com/spreadsheets/d/${normal[1]}/export?format=xlsx`,
      note: 'Recognised a Google Sheet. It must be shared so that anyone with the link can view it.',
    };
  }

  // A bare sheet id.
  if (/^[\w-]{30,}$/.test(raw)) {
    return {
      url: `https://docs.google.com/spreadsheets/d/${raw}/export?format=xlsx`,
      note: 'Treated as a Google Sheet id.',
    };
  }

  return { url: raw, note: null };
}

/** xlsx is a zip, so it always begins "PK". Anything else is not a workbook. */
function looksLikeWorkbook(buf: ArrayBuffer): boolean {
  const head = new Uint8Array(buf.slice(0, 2));
  return head[0] === 0x50 && head[1] === 0x4b;
}

async function fetchWorkbook(c: SheetConnection): Promise<ArrayBuffer> {
  if (c.kind === 'file') {
    const buf = await readFile(c.location);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  }
  const res = await fetch(c.location, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KEEL/1.0)' },
  });

  if (res.status === 404) {
    throw new Error(
      'Google could not find that sheet. Check the link, and make sure Share → ' +
      'General access is set to “Anyone with the link”.',
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error(
      'Google refused access. In the sheet, choose Share → General access → ' +
      '“Anyone with the link”, set it to Viewer, then paste the link again.',
    );
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching the sheet`);

  const buf = await res.arrayBuffer();

  // A private Google Sheet answers 200 with a sign-in page, not an error. That
  // is the single most common way this goes wrong, so name it precisely rather
  // than letting the parser fail with something unhelpful.
  if (!looksLikeWorkbook(buf)) {
    const head = new TextDecoder().decode(buf.slice(0, 400)).toLowerCase();
    if (head.includes('<html') || head.includes('sign in') || head.includes('accounts.google')) {
      throw new Error(
        'That link returned a web page rather than a spreadsheet — the sheet is not shared. ' +
        'Open it, choose Share → General access → “Anyone with the link” (Viewer), and try again.',
      );
    }
    throw new Error('That URL did not return an .xlsx workbook.');
  }
  return buf;
}

/** Confirm a source is reachable and readable before accepting it. */
export async function probe(kind: 'file' | 'url', location: string): Promise<{ ok: boolean; detail: string; resolved?: string }> {
  try {
    if (kind === 'file') {
      // A deployed instance has no access to the operator's disk. Say so rather
      // than failing with ENOENT, which reads like a typo.
      if (process.env.VERCEL) {
        return {
          ok: false,
          detail: 'This instance is deployed, so it cannot read a file on your machine. Connect a Google Sheet instead.',
        };
      }
      const s = await stat(location);
      if (!s.isFile()) return { ok: false, detail: 'That path is not a file.' };
      if (!/\.xlsx$/i.test(location)) return { ok: false, detail: 'Expected a .xlsx file.' };
      return { ok: true, detail: `${(s.size / 1024).toFixed(0)} KB, last modified ${s.mtime.toISOString().slice(0, 16).replace('T', ' ')}`, resolved: location };
    }
    const { url, note } = normaliseSheetUrl(location);
    const buf = await fetchWorkbook({ kind, location: url } as SheetConnection);
    return {
      ok: true,
      detail: `${(buf.byteLength / 1024).toFixed(0)} KB downloaded${note ? ` · ${note}` : ''}`,
      resolved: url,
    };
  } catch (e) {
    return { ok: false, detail: String(e).replace(/^Error:\s*/, '').slice(0, 160) };
  }
}

// ── Change detection ───────────────────────────────────────────────────────

interface Snapshot {
  components: Record<string, { usable: number; current: number; usage: number; safety: number }>;
  purchaseOrders: Record<string, { qty: number; due: string; status: string }>;
  productionOrders: Record<string, { units: number; deadline: string; priority: string }>;
  suppliers: Record<string, { price: number; qty: number; lead: number }>;
}

function snapshot(run: RunState): Snapshot {
  return {
    components: Object.fromEntries(run.components.map((c) => [c.id, {
      usable: c.usableStock, current: c.currentStock, usage: c.dailyUsage, safety: c.safetyStock,
    }])),
    purchaseOrders: Object.fromEntries(run.purchaseOrders.map((p) => [p.id, {
      qty: p.quantity, due: p.expectedDelivery.slice(0, 10), status: p.status,
    }])),
    productionOrders: Object.fromEntries(run.productionOrders.map((p) => [p.id, {
      units: p.unitsPlanned, deadline: p.deadline.slice(0, 10), priority: p.priority,
    }])),
    suppliers: Object.fromEntries(run.suppliers.map((s) => [s.id, {
      price: s.unitPrice, qty: s.availableQuantity, lead: s.leadTimeDays,
    }])),
  };
}

/**
 * Diff two snapshots into sentences a person would say.
 *
 * "usable stock 390 → 120" is worth an audit line. A hash change on its own is
 * not — somebody may have widened a column.
 */
function diff(before: Snapshot, after: Snapshot): string[] {
  const out: string[] = [];

  for (const [id, a] of Object.entries(after.components)) {
    const b = before.components[id];
    if (!b) { out.push(`${id} added to the Inventory sheet`); continue; }
    if (b.usable !== a.usable) out.push(`${id} usable stock ${b.usable} → ${a.usable}`);
    if (b.current !== a.current) out.push(`${id} ERP stock ${b.current} → ${a.current}`);
    if (b.usage !== a.usage) out.push(`${id} daily usage ${b.usage} → ${a.usage}`);
    if (b.safety !== a.safety) out.push(`${id} safety stock ${b.safety} → ${a.safety}`);
  }
  for (const id of Object.keys(before.components)) {
    if (!after.components[id]) out.push(`${id} removed from the Inventory sheet`);
  }

  for (const [id, a] of Object.entries(after.purchaseOrders)) {
    const b = before.purchaseOrders[id];
    if (!b) { out.push(`${id} added to the Purchase Orders sheet`); continue; }
    if (b.qty !== a.qty) out.push(`${id} quantity ${b.qty} → ${a.qty}`);
    if (b.due !== a.due) out.push(`${id} expected delivery ${b.due} → ${a.due}`);
    if (b.status !== a.status) out.push(`${id} status ${b.status} → ${a.status}`);
  }
  for (const id of Object.keys(before.purchaseOrders)) {
    if (!after.purchaseOrders[id]) out.push(`${id} removed — order cancelled`);
  }

  for (const [id, a] of Object.entries(after.productionOrders)) {
    const b = before.productionOrders[id];
    if (!b) { out.push(`${id} added to the Production sheet`); continue; }
    if (b.units !== a.units) out.push(`${id} units planned ${b.units} → ${a.units}`);
    if (b.deadline !== a.deadline) out.push(`${id} deadline ${b.deadline} → ${a.deadline}`);
    if (b.priority !== a.priority) out.push(`${id} priority ${b.priority} → ${a.priority}`);
  }

  for (const [id, a] of Object.entries(after.suppliers)) {
    const b = before.suppliers[id];
    if (!b) { out.push(`${id} added to the Suppliers sheet`); continue; }
    if (b.price !== a.price) out.push(`${id} unit price ₹${b.price} → ₹${a.price}`);
    if (b.qty !== a.qty) out.push(`${id} available quantity ${b.qty} → ${a.qty}`);
    if (b.lead !== a.lead) out.push(`${id} lead time ${b.lead}d → ${a.lead}d`);
  }

  return out;
}

export interface SyncResult {
  checked: boolean;
  changed: boolean;
  diff: string[];
  error: string | null;
  /** Present on the first read, so a mis-shaped workbook is caught at connect
   *  time rather than sitting there quietly doing nothing. */
  report?: import('./spreadsheet').ImportReport;
}

/**
 * Check the connected sheet and apply it if it has moved.
 *
 * Called at the top of every perceive, so re-reading the ERP is part of looking
 * at the world rather than a separate thing someone has to trigger.
 */
export async function syncSheet(run: RunState): Promise<SyncResult> {
  const c = run.sheet;
  if (!c) return { checked: false, changed: false, diff: [], error: null };

  c.lastCheckedAt = new Date().toISOString();
  c.checks += 1;

  let buf: ArrayBuffer;
  try {
    buf = await fetchWorkbook(c);
    c.lastError = null;
  } catch (e) {
    c.lastError = String(e).replace(/^Error:\s*/, '').slice(0, 160);
    return { checked: true, changed: false, diff: [], error: c.lastError };
  }

  const hash = createHash('sha1').update(Buffer.from(buf)).digest('hex');
  if (hash === c.contentHash) {
    return { checked: true, changed: false, diff: [], error: null };
  }

  const before = snapshot(run);
  const first = c.contentHash === null;

  let report;
  try {
    report = await importWorkbook(run, buf);
  } catch (e) {
    c.lastError = `Read the file but could not parse it: ${String(e).slice(0, 140)}`;
    return { checked: true, changed: false, diff: [], error: c.lastError };
  }

  c.contentHash = hash;
  const changes = first ? [] : diff(before, snapshot(run));

  // The bytes moved but nothing the agent cares about did — a widened column, a
  // recalculated formula, a resave. Not worth an audit line.
  if (!first && changes.length === 0) {
    return { checked: true, changed: false, diff: [], error: null, report };
  }

  c.lastChangedAt = new Date().toISOString();
  c.changes += 1;
  c.lastDiff = changes;

  return { checked: true, changed: true, diff: changes, error: null, report };
}
