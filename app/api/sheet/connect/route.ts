import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { normaliseSheetUrl, probe, syncSheet, type SheetConnection } from '@/lib/io/sheetSync';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: Request) {
  const { runId, kind, location, disconnect } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'run not found' }, { status: 404 });

  if (disconnect) {
    run.sheet = undefined;
    await store.set(run);
    return NextResponse.json({ ok: true, disconnected: true });
  }

  const path = String(location ?? '').trim();
  if (!path) return NextResponse.json({ error: 'no location given' }, { status: 400 });

  const check = await probe(kind, path);
  if (!check.ok) return NextResponse.json({ error: check.detail }, { status: 400 });

  // Store the resolved export URL, not what was pasted, so every later poll
  // hits the same address the probe succeeded on.
  const resolved = kind === 'url' ? normaliseSheetUrl(path).url : path;

  const connection: SheetConnection = {
    kind, location: resolved,
    displayLocation: path,
    connectedAt: new Date().toISOString(),
    lastCheckedAt: null, lastChangedAt: null, contentHash: null,
    checks: 0, changes: 0, lastError: null, lastDiff: [],
  };
  run.sheet = connection;

  // First sync loads the sheet without reporting a diff — there is nothing to
  // compare against yet, and a wall of "added" lines would be noise.
  const first = await syncSheet(run);
  if (first.error) {
    run.sheet = undefined;
    return NextResponse.json({ error: first.error }, { status: 400 });
  }

  // A workbook we can read but whose tabs we do not recognise is worse than one
  // that fails outright: it connects, reports success, and changes nothing.
  if (!first.report?.sheetsFound.length) {
    run.sheet = undefined;
    return NextResponse.json({
      error:
        'That spreadsheet opened, but none of its tabs match what the agent reads. ' +
        'It needs tabs named Inventory, Purchase Orders, Suppliers and Production Orders. ' +
        'Download the template, paste your data into it, and connect that instead.',
    }, { status: 400 });
  }

  run.dataSource = { kind: 'spreadsheet', name: path, importedAt: new Date().toISOString() };
  run.audit.push({
    id: run.audit.length + 1,
    cycle: run.cycle,
    simClock: run.simClock,
    riskId: null,
    kind: 'injection',
    headline:
      `Connected to live spreadsheet (${kind}) — ${run.components.length} components, ` +
      `${run.suppliers.length} suppliers, ${run.purchaseOrders.length} open orders. ` +
      `The agent re-reads it every cycle.`,
  });

  await store.set(run);
  return NextResponse.json({
    ok: true,
    detail: check.detail,
    sheetsFound: first.report.sheetsFound,
    warnings: first.report.warnings,
    sheet: run.sheet,
  });
}
