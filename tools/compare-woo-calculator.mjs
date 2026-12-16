// Compares the additive estimate with every rule combination of the Wizard
// of Odds blackjack house edge calculator ("optimal results" column:
// composition-dependent strategy, fresh shoe every hand). The page holds a
// table of 3,456 rule sets plus a 6:5 adjustment per deck count; the script
// downloads it (or reads a saved copy), parses it and keeps nothing on disk.
//   node tools/compare-woo-calculator.mjs [url | saved-page.html]
import { readFileSync, existsSync } from 'node:fs';
import { estimate } from '../src/estimate.js';

const url = process.argv[2] || 'https://wizardofodds.com/games/blackjack/calculator/';
const html = existsSync(url)
  ? readFileSync(url, 'utf8')
  : await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } })).text();
const table = JSON.parse(readFileSync(new URL('../data/rule-effects.json', import.meta.url), 'utf8'));

// Form order on the page: decks, soft 17, DAS, double on, resplit to,
// resplit aces, hit split aces, lose only original bet to a dealer
// blackjack (i.e. the dealer peeks), late surrender.
const DECKS = [1, 2, 4, 5, 6, 8];
// Some cells are assigned twice in the page script; the later value wins there too.
const cells = [...new Map([...html.matchAll(/edgeTable((?:\[\d\]){9})=(-?[\d.]+);/g)].map((m) => [m[1], m])).values()];
const pay65 = [...html.matchAll(/SELECT1\[(\d)\]\.checked\) \{ edgeValue\+=([\d.]+);/g)]
  .reduce((m, x) => ({ ...m, [x[1]]: Number(x[2]) }), {});
if (cells.length !== 3456 || Object.keys(pay65).length !== 6) throw new Error(`page layout changed: ${cells.length} cells`);

const errs = [];
for (const [, idx, val] of cells) {
  const [dk, h17, das, dbl, rs, rsa, hsa, peek, ls] = idx.match(/\d/g).map(Number);
  for (const sixFive of [false, true]) {
    const rules = {
      decks: DECKS[dk], h17: !!h17, das: !!das, doubleOn: ['any', '9-11', '10-11'][dbl],
      splitHands: [2, 3, 4][rs], resplitAces: !!rsa, hitSplitAces: !!hsa,
      enhc: !peek, surrender: ls ? 'late' : 'none', payout: sixFive ? 1.2 : 1.5,
    };
    const woo = Number(val) + (sixFive ? pay65[dk] : 0);
    errs.push({ rules, woo, gap: estimate(table, rules).houseEdge - woo });
  }
}

const abs = errs.map((e) => Math.abs(e.gap)).sort((a, b) => a - b);
const q = (p) => abs[Math.floor(p * (abs.length - 1))];
console.log(`rule sets compared   ${abs.length}`);
console.log(`median gap           ${q(0.5).toFixed(3)} points`);
console.log(`95th percentile      ${q(0.95).toFixed(3)} points`);
console.log(`largest gap          ${abs.at(-1).toFixed(3)} points`);
console.log(`within 0.05 points   ${(100 * abs.filter((x) => x <= 0.05).length / abs.length).toFixed(1)}%`);
for (const d of DECKS) {
  const g = errs.filter((e) => e.rules.decks === d).map((e) => Math.abs(e.gap));
  console.log(`  ${d} deck${d > 1 ? 's' : ' '}  median ${g.sort((a, b) => a - b)[g.length >> 1].toFixed(3)}  max ${Math.max(...g).toFixed(3)}`);
}
const peek = errs.filter((e) => !e.rules.enhc).map((e) => Math.abs(e.gap)).sort((a, b) => a - b);
console.log(`dealer peeks only    median ${peek[peek.length >> 1].toFixed(3)}  max ${peek.at(-1).toFixed(3)}  (${peek.length} rule sets)`);
const worst = errs.reduce((a, b) => (Math.abs(b.gap) > Math.abs(a.gap) ? b : a));
console.log('largest gap at', JSON.stringify(worst.rules), `woo ${worst.woo.toFixed(4)}%`);
