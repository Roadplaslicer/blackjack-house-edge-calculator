// Checks of data/rule-effects.json that need no long engine run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { payoutEffect } from '../tools/build-effects.mjs';

const table = JSON.parse(readFileSync(new URL('../data/rule-effects.json', import.meta.url), 'utf8'));
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

test('every rule the engine models has a value for every deck count', () => {
  for (const o of table.options) {
    const src = o.engine ?? o.wooCalculator;
    for (const d of table.decks) assert.equal(typeof src[d], 'number', `${o.id} ${d}`);
  }
});

// Appendix 9 prints the whole-game return for these exact base rules.
test('base edge matches Wizard of Odds Appendix 9 to 0.0002 for 1 to 8 decks', () => {
  for (const d of table.decks) near(table.base.engine[d], table.base.appendix9[d], 0.0002, `${d} decks`);
});

test('8-deck effects match the Wizard of Odds house edge calculator to 0.001', () => {
  for (const o of table.options) {
    if (!o.engine || o.wooCalculator8 == null) continue;
    near(o.engine[8], o.wooCalculator8, 0.001, o.id);
  }
});

test('payout effects follow the closed form', () => {
  for (const o of table.options.filter((x) => x.field === 'payout')) {
    for (const d of table.decks) near(o.engine[d], payoutEffect(d, o.value), 0.00005, `${o.id} ${d}`);
  }
});

test('additive check: estimate within 0.1 points of the exact engine on every stored rule set', () => {
  const rows = JSON.parse(readFileSync(new URL('../data/additive-check.json', import.meta.url), 'utf8'));
  assert.ok(rows.length >= 26);
  for (const r of rows) near(r.estimate, r.exact, 0.1, r.rules);
});
