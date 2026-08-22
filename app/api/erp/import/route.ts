import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { importWorkbook } from '@/lib/io/spreadsheet';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: Request) {
  const form = await req.formData();
  const runId = String(form.get('runId') ?? '');
  const file = form.get('file');

  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'run not found' }, { status: 404 });
  if (!(file instanceof File)) return NextResponse.json({ error: 'no file uploaded' }, { status: 400 });

  try {
    const buf = await file.arrayBuffer();
    const report = await importWorkbook(run, buf);

    run.dataSource = { kind: 'spreadsheet', name: file.name, importedAt: new Date().toISOString() };
    run.audit.push({
      id: run.audit.length + 1,
      cycle: run.cycle,
      simClock: run.simClock,
      riskId: null,
      kind: 'injection',
      headline:
        `ERP loaded from spreadsheet "${file.name}" — ${report.components} components, ` +
        `${report.suppliers} suppliers, ${report.purchaseOrders} open orders, ` +
        `${report.productionOrders} production orders. Risks cleared for re-evaluation.`,
    });

    await store.set(run);
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    return NextResponse.json(
      { error: `Could not read that workbook: ${String(e).slice(0, 200)}` },
      { status: 400 },
    );
  }
}
