import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estimate, expectedLoss } from '../src/estimate.js';

const table = JSON.parse(readFileSync(new URL('../data/rule-effects.json', import.meta.url), 'utf8'));
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const opt = Object.fromEntries(table.options.map((o) => [o.id, o]));

test('base rules return the exact base edge for each deck count', () => {
  for (const d of table.decks) {
    const r = estimate(table, { ...table.base.rules, decks: d });
    assert.equal(r.parts.length, 0);
    close(r.houseEdge, table.base.engine[d]);
  }
});

test('every option alone adds its own effect at that deck count', () => {
  for (const d of table.decks) {
    for (const o of table.options) {
      const r = estimate(table, { ...table.base.rules, decks: d, [o.field]: o.value });
      assert.equal(r.parts.length, 1, o.id);
      close(r.houseEdge, table.base.engine[d] + (o.engine ? o.engine[d] : o.wooCalculator[d]));
    }
  }
});

test('effects add up across rules', () => {
  const r = estimate(table, { decks: 6, h17: true, payout: 1.2, surrender: 'late' });
  close(r.houseEdge, table.base.engine[6] + opt.h17.engine[6] + opt['pays-6-5'].engine[6] + opt['late-surrender'].engine[6]);
  assert.deepEqual(r.parts.map((p) => p.id), ['h17', 'late-surrender', 'pays-6-5']);
});

test('no-hole-card play uses the published figure', () => {
  const r = estimate(table, { decks: 8, enhc: true });
  assert.equal(r.parts[0].source, 'wizard-of-odds');
  close(r.parts[0].effect, 0.1117);
});

test('an unknown rule value is refused', () => {
  assert.throws(() => estimate(table, { decks: 3 }), /no rule effect for decks/);
  assert.throws(() => estimate(table, { payout: 1.3 }), /payout/);
});

test('expected loss is edge times initial bets', () => {
  close(expectedLoss(0.5, 25, 70, 3), 26.25);
  close(expectedLoss(-0.2, 10, 100, 1), -2);
});
