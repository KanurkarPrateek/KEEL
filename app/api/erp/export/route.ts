import { NextResponse } from 'next/server';
import { store } from '@/lib/store';
import { exportWorkbook } from '@/lib/io/spreadsheet';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const runId = new URL(req.url).searchParams.get('runId') ?? '';
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const buf = await exportWorkbook(run);
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="keel-${run.scenario}-erp.xlsx"`,
    },
  });
}
