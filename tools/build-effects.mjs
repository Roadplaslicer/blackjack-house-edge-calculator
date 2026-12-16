// Fills the "engine" values of data/rule-effects.json. For each deck count
// it computes the exact house edge of the base rules, then of the base
// rules with one option changed; the effect is the difference. Payout
// options only touch player blackjacks, so their effect is worked out in
// closed form (test/engine.test.js checks 6:5 against a full engine run).
// One worker per deck count; about 2 minutes on an Apple M4.
//   node tools/build-effects.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { exactHouseEdge } from './exact.mjs';
import { fullShoe } from '../vendor/blackjack.js';

const path = new URL('../data/rule-effects.json', import.meta.url);
const round = (x) => Math.round(x * 10000) / 10000;

// House edge change, in points, of paying `pays` instead of 3:2.
export function payoutEffect(decks, pays) {
  const s = fullShoe(decks);
  const n = s.reduce((a, b) => a + b, 0);
  const a = s[1], t = s[10];
  const pPlayer = 2 * (a / n) * (t / (n - 1));
  const pDealerToo = 2 * ((a - 1) / (n - 2)) * ((t - 1) / (n - 3));
  return pPlayer * (1 - pDealerToo) * (1.5 - pays) * 100;
}

if (isMainThread && import.meta.url === `file://${process.argv[1]}`) {
  const table = JSON.parse(readFileSync(path, 'utf8'));
  const results = await Promise.all(table.decks.map((decks) => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { decks, table } });
    w.on('message', resolve);
    w.on('error', reject);
  })));
  table.base.engine = {};
  for (const o of table.options) o.engine = o.note ? null : {};
  for (const r of results) {
    table.base.engine[r.decks] = round(r.base);
    for (const o of table.options) {
      if (o.note) continue;
      o.engine[r.decks] = round(o.field === 'payout' ? payoutEffect(r.decks, o.value) : r.effects[o.id]);
    }
  }
  writeFileSync(path, JSON.stringify(table, null, 2) + '\n');
  for (const r of results) console.log(`${r.decks} decks  base ${r.base.toFixed(4)}  appendix 9 ${table.base.appendix9[r.decks].toFixed(4)}`);
  console.log('effect           ' + table.decks.map((d) => `${d}D`.padStart(8)).join(''));
  for (const o of table.options) {
    if (!o.engine) continue;
    console.log(o.id.padEnd(17) + table.decks.map((d) => o.engine[d].toFixed(4).padStart(8)).join(''));
  }
} else if (!isMainThread) {
  const { decks, table } = workerData;
  const baseRules = { ...table.base.rules, decks };
  const base = exactHouseEdge(baseRules);
  const effects = {};
  for (const o of table.options) {
    if (o.note || o.field === 'payout') continue;
    effects[o.id] = exactHouseEdge({ ...baseRules, [o.field]: o.value }) - base;
  }
  parentPort.postMessage({ decks, base, effects });
}
