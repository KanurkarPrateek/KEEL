import { parseCommitment } from '../lib/solve/claims';
const CASES: [string, boolean][] = [
  ['Sir the material is already dispatched yesterday evening itself, vehicle has left our Bhiwandi warehouse.', true],
  ['The shipment has been dispatched and is on its way to you.', true],
  ['We despatched it this morning.', true],
  ['Goods picked up by transporter at 6pm.', true],
  ['We will dispatch 600 units on 2026-09-04.', false],
  ['We are going to ship it Thursday.', false],
  ['We are still arranging transport.', false],
];
let pass = 0;
for (const [text, expect] of CASES) {
  const got = parseCommitment(text).claims.some((c) => c.kind === 'dispatched');
  const ok = got === expect;
  if (ok) pass++;
  console.log(`${ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m'} claim=${String(got).padEnd(5)} expect=${String(expect).padEnd(5)} "${text.slice(0, 62)}"`);
}
console.log(`\n${pass}/${CASES.length} passed`);
