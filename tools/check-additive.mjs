// Compares the additive estimate with the exact engine on whole rule sets,
// including the 18 sets Wizard of Odds Appendix 9 publishes.
// Writes data/additive-check.json and prints a markdown table.
//   node tools/check-additive.mjs          all 26 rule sets, about 3.5 minutes
//   node tools/check-additive.mjs --quick  three rule sets
import { readFileSync, writeFileSync } from 'node:fs';
import { estimate, DEFAULT_RULES } from '../src/estimate.js';
import { exactHouseEdge } from './exact.mjs';

const table = JSON.parse(readFileSync(new URL('../data/rule-effects.json', import.meta.url), 'utf8'));

// House edge printed at the top of each Appendix 9 page (minus the
// "expected return of game"), resplits to 4 hands, no resplit of aces.
// https://wizardofodds.com/games/blackjack/appendix/9/6ds17r4/
const APPENDIX_9 = [
  [1, false, true, -0.1839], [1, false, false, -0.0423],
  [1, true, true, 0.0072], [1, true, false, 0.1513],
  [2, false, true, 0.1779], [2, false, false, 0.3208],
  [2, true, true, 0.3797], [2, true, false, 0.5252],
  [4, false, true, 0.3471], [4, false, false, 0.4893],
  [5, false, true, 0.3804], [5, false, false, 0.5225],
  [6, false, true, 0.4026], [6, false, false, 0.5445],
  [6, true, true, 0.6151], [6, true, false, 0.7598],
  [8, false, true, 0.4304], [8, false, false, 0.5721],
];

const SETS = [
  ...APPENDIX_9.map(([decks, h17, das, pub]) => ({ rules: { decks, h17, das }, published: pub })),
  { rules: { decks: 6, h17: true, das: true, surrender: 'late' } },
  { rules: { decks: 6, h17: false, das: true, surrender: 'late', resplitAces: true } },
  { rules: { decks: 6, h17: false, das: true, payout: 1.2 } },
  { rules: { decks: 6, h17: true, das: true, payout: 1.2 } },
  { rules: { decks: 1, h17: true, das: false, payout: 1.2 } },
  { rules: { decks: 1, h17: true, das: false, doubleOn: '10-11', payout: 1.2 } },
  { rules: { decks: 2, h17: true, das: true, surrender: 'late', resplitAces: true } },
  { rules: { decks: 8, h17: true, das: false, splitHands: 2, doubleOn: '9-11' } },
];

export function describe(rules) {
  const r = { ...DEFAULT_RULES, ...rules };
  const out = [`${r.decks}D`, r.h17 ? 'H17' : 'S17', r.das ? 'DAS' : 'no DAS'];
  if (r.doubleOn !== 'any') out.push(`D${r.doubleOn}`);
  if (r.splitHands !== 4) out.push(`split to ${r.splitHands}`);
  if (r.resplitAces) out.push('RSA');
  if (r.hitSplitAces) out.push('hit split aces');
  if (r.surrender === 'late') out.push('LS');
  if (r.payout !== 1.5) out.push({ 1.2: '6:5', 1.4: '7:5', 1: '1:1', 2: '2:1' }[r.payout]);
  return out.join(' ');
}

const quick = process.argv.includes('--quick');
const sets = quick ? [SETS[12], SETS[18], SETS[23]] : SETS;
const f = (x) => (x == null ? '' : `${x.toFixed(3)}%`);
const sgn = (x) => `${x >= 0 ? '+' : ''}${x.toFixed(3)}`;

const rows = [];
console.log('| Rules | Published | Exact (engine) | Estimate | Estimate minus exact |');
console.log('|---|---|---|---|---|');
for (const s of sets) {
  const rules = { ...DEFAULT_RULES, ...s.rules };
  const exact = exactHouseEdge(rules);
  const est = estimate(table, rules).houseEdge;
  rows.push({ rules: describe(rules), published: s.published ?? null, exact: +exact.toFixed(4), estimate: +est.toFixed(4) });
  console.log(`| ${describe(rules)} | ${f(s.published)} | ${f(exact)} | ${f(est)} | ${sgn(est - exact)} |`);
}
const worst = Math.max(...rows.map((r) => Math.abs(r.estimate - r.exact)));
console.log(`\nlargest gap ${worst.toFixed(3)} points over ${rows.length} rule sets`);
if (!quick) writeFileSync(new URL('../data/additive-check.json', import.meta.url), JSON.stringify(rows, null, 2) + '\n');
