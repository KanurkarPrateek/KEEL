import { NextResponse } from 'next/server';
import { store } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { runId, approvalId, decision } = await req.json();
  const run = await store.get(runId);
  if (!run) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const approval = run.approvals.find((a) => a.id === approvalId);
  if (!approval) return NextResponse.json({ error: 'unknown approval' }, { status: 404 });

  approval.decision = decision;
  approval.decidedAt = run.simClock;
  run.status = 'running';

  const risk = run.risks.find((r) => r.id === approval.brief.riskId);
  if (risk) {
    // A rejection is not the end of the matter — it reopens the risk so the
    // agent has to find something under the threshold.
    risk.status = 'open';
    if (decision === 'approved') {
      risk.planId = approval.brief.planId;
      risk.openQuestions = risk.openQuestions.filter((q) => !q.startsWith('Rejected:'));
    } else {
      risk.planId = null;
      risk.openQuestions.push(
        `Rejected: ${approval.brief.planId} at ₹${approval.brief.totalCost.toLocaleString('en-IN')} — find an option under ₹${run.budget.autonomousThreshold.toLocaleString('en-IN')}`,
      );
    }
  }

  run.audit.push({
    id: run.audit.length + 1,
    cycle: run.cycle,
    simClock: run.simClock,
    riskId: approval.brief.riskId,
    kind: decision === 'approved' ? 'decision' : 'replan',
    headline: decision === 'approved'
      ? `Human APPROVED ${approval.brief.planId} at ₹${approval.brief.totalCost.toLocaleString('en-IN')}`
      : `Human REJECTED ${approval.brief.planId} — agent must find a plan under the ₹${run.budget.autonomousThreshold.toLocaleString('en-IN')} threshold`,
  });

  await store.set(run);
  return NextResponse.json({ ok: true });
}
