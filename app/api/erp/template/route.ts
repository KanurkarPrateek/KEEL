import { templateWorkbook } from '@/lib/io/spreadsheet';

export const dynamic = 'force-dynamic';

export async function GET() {
  const buf = await templateWorkbook();
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="keel-erp-template.xlsx"',
    },
  });
}
