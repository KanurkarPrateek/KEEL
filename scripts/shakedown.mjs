/**
 * Long-run shakedown.
 *
 * Everything so far has been tested in 5–10 cycle bursts. The failure modes
 * that matter on stage are the ones that only appear over a long run: loops,
 * budget exhaustion, risks that never close, degradation after an injection.
 */
const BASE = 'http://localhost:3000';
const CYCLES = Number(process.argv[2] ?? 35);
const SEED = Number(process.argv[3] ?? Math.floor(Math.random() * 100000));
const SCENARIO = process.argv[4] ?? 'S7';

const post = async (path, body) => {
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return r.json();
};
const get = async (path) => (await fetch(BASE + path)).json();

const t0 = Date.now();
const { runId } = await post('/api/run', { scenario: SCENARIO, seed: SEED });
console.log(`\x1b[1mSHAKEDOWN\x1b[0m  ${SCENARIO} · seed ${SEED} · ${CYCLES} cycles`);
console.log(`run ${runId}\n`);

const toolCounts = {};
const problems = [];
const timings = [];
let errors = 0, noTool = 0, blocked = 0, lastTool = null, sameToolStreak = 0, maxStreak = 0;
let approvalsHandled = 0;

// Injections mid-run, and a human decision the moment one is asked for.
const INJECT_AT = { 12: 'stock_correction', 20: 'priority_flip', 28: 'expedite_withdrawn' };

for (let i = 1; i <= CYCLES; i++) {
  if (INJECT_AT[i]) {
    const r = await post('/api/inject', { runId, kind: INJECT_AT[i] });
    console.log(`\x1b[35m  ⚡ INJECT ${INJECT_AT[i]}\x1b[0m — ${(r.headline ?? '').slice(0, 90)}`);
  }

  const started = Date.now();
  let d;
  try {
    d = await post('/api/agent/tick', { runId });
  } catch (e) {
    errors++; problems.push(`c${i}: transport failure ${String(e).slice(0, 80)}`);
    continue;
  }
  const ms = Date.now() - started;
  timings.push(ms);

  if (d.error) {
    errors++; problems.push(`c${i}: ${String(d.error).slice(0, 110)}`);
    console.log(`\x1b[31m  c${d.cycle ?? i} ERROR ${String(d.error).slice(0, 80)}\x1b[0m`);
    continue;
  }

  if (!d.tool) {
    noTool++;
    if (d.done) { console.log(`\x1b[32m  c${d.cycle} — run reported done\x1b[0m`); break; }
    problems.push(`c${d.cycle}: produced no tool call`);
  } else {
    toolCounts[d.tool] = (toolCounts[d.tool] ?? 0) + 1;
    sameToolStreak = d.tool === lastTool ? sameToolStreak + 1 : 0;
    maxStreak = Math.max(maxStreak, sameToolStreak);
    lastTool = d.tool;
  }
  if (d.result?.blocked) blocked++;

  const flag = (d.headlines ?? []).find((h) =>
    /claimed|CONTRADICT|Approval|disagree|reopened|Spreadsheet/.test(h));
  console.log(
    `  c${String(d.cycle).padStart(2)} ${String(d.tool ?? '—').padEnd(24)} ${String(ms).padStart(5)}ms` +
    (flag ? `\n      \x1b[33m⚑ ${flag.slice(0, 108)}\x1b[0m` : ''),
  );

  // Answer approvals as a human would: approve the first, reject the second.
  const state = await get(`/api/run/${runId}`);
  const pending = state.run.approvals.filter((a) => a.decision === 'pending');
  for (const a of pending) {
    const decision = approvalsHandled === 0 ? 'approved' : 'rejected';
    await post('/api/approvals', { runId, approvalId: a.id, decision });
    approvalsHandled++;
    console.log(`\x1b[36m      ⇧ human ${decision.toUpperCase()} ${a.id} (₹${a.brief.totalCost.toLocaleString('en-IN')})\x1b[0m`);
  }
}

const final = await get(`/api/run/${runId}`);
const r = final.run;
const sc = final.scorecard;
const cf = final.counterfactual;

const openRisks = r.risks.filter((x) => !['resolved', 'accepted'].includes(x.status));
const criticalOpen = openRisks.filter((x) => x.severity === 'critical');
const avg = Math.round(timings.reduce((a, b) => a + b, 0) / Math.max(timings.length, 1));

console.log(`\n${'─'.repeat(74)}`);
console.log(`\x1b[1mRESULT\x1b[0m  ${r.cycle} cycles · ${r.toolCallsUsed}/${r.toolCallBudget} tool calls · ${Math.round((Date.now() - t0) / 1000)}s wall`);
console.log(`        avg ${avg}ms/cycle · slowest ${Math.max(...timings)}ms`);
console.log(`\nHEALTH`);
console.log(`  errors                 ${errors}`);
console.log(`  cycles with no tool    ${noTool}`);
console.log(`  redundant calls blocked${String(blocked).padStart(3)}`);
console.log(`  longest same-tool run  ${maxStreak}${maxStreak >= 4 ? '  \x1b[31m← possible loop\x1b[0m' : ''}`);
console.log(`  approvals handled      ${approvalsHandled}`);
console.log(`  risks open at end      ${openRisks.length} (${criticalOpen.length} critical)`);
console.log(`  budget committed       ₹${r.budget.spent.toLocaleString('en-IN')} of ₹${r.budget.emergencyTotal.toLocaleString('en-IN')}`);

console.log(`\nTOOL DISTRIBUTION`);
Object.entries(toolCounts).sort((a, b) => b[1] - a[1]).forEach(([t, n]) => {
  console.log(`  ${t.padEnd(26)} ${'█'.repeat(n)} ${n}`);
});

console.log(`\nSCORECARD`);
sc.lines.forEach((l) => console.log(`  ${l.label.padEnd(24)} ${l.weight.toFixed(2)} × ${l.score.toFixed(2)} = ${l.weighted.toFixed(3)}  ${l.note.slice(0, 44)}`));
console.log(`  ${'FINAL'.padEnd(24)}                  \x1b[1m${sc.final.toFixed(3)}\x1b[0m`);

console.log(`\nCOUNTERFACTUAL`);
console.log(`  exposure avoided       ₹${cf.netSaved.toLocaleString('en-IN')}`);

if (problems.length) {
  console.log(`\n\x1b[31mPROBLEMS (${problems.length})\x1b[0m`);
  problems.slice(0, 14).forEach((p) => console.log(`  · ${p}`));
} else {
  console.log(`\n\x1b[32mNo problems recorded.\x1b[0m`);
}
console.log(`\n${BASE}/run/${runId}`);
