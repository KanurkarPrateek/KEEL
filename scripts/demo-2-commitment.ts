/**
 * PART 2 — Is this supplier reply a commitment, or a feeling?
 */
import { parseCommitment } from '../lib/solve/claims';

const REPLIES = [
  {
    who: 'SUP-21  (the one we were actually sent)',
    body: 'Due to transport issues, delivery may be delayed by 5-7 days. We are trying to resolve this and will update soon.',
  },
  {
    who: 'SUP-42  (a firm commitment)',
    body: 'Confirmed. We will despatch 600 units on 2026-09-04 by road, arriving your Pune plant the same evening.',
  },
  {
    who: 'SUP-21  (a claim of fact)',
    body: 'The shipment has been dispatched and is on its way to you.',
  },
  {
    who: 'SUP-63  (looks firm, is not)',
    body: 'We can allocate 400 units and it should reach you around the 5th. Working on the balance.',
  },
];

const g = (s: string) => `\x1b[32m${s}\x1b[0m`;
const r = (s: string) => `\x1b[31m${s}\x1b[0m`;
const y = (s: string) => `\x1b[33m${s}\x1b[0m`;
const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;

for (const reply of REPLIES) {
  const p = parseCommitment(reply.body);
  console.log(`\n\x1b[1m${reply.who}\x1b[0m`);
  console.log(dim(`  "${reply.body}"`));
  console.log('');
  console.log(`  date       ${p.date ? g(p.date) : r('none')}`);
  console.log(`  quantity   ${p.quantity ? g(String(p.quantity)) : r('none')}`);
  console.log(`  hedges     ${p.hedges.length ? y(p.hedges.join(', ')) : g('none')}`);
  console.log(`  VERDICT    ${p.isFirm ? g('FIRM COMMITMENT → plan may be updated') : r('NON-COMMITMENT → PO excluded from coverage, demand specifics')}`);
  if (p.claims.length) {
    for (const c of p.claims) {
      console.log(`  ${y('CLAIM')}      "${c.kind}" — a statement of fact. Must be checked against evidence before it changes anything.`);
    }
  }
}
console.log('');
