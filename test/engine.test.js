// Full engine runs, about 20 s each on an Apple M4.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exactHouseEdge } from '../tools/exact.mjs';

const table = JSON.parse(readFileSync(new URL('../data/rule-effects.json', import.meta.url), 'utf8'));
const opt = Object.fromEntries(table.options.map((o) => [o.id, o]));

test('6-deck H17 and 6:5 effects recomputed with the engine equal the stored values', () => {
  const rules = { ...table.base.rules, decks: 6 };
  const base = exactHouseEdge(rules);
  assert.ok(Math.abs(base - table.base.engine[6]) < 0.0001);
  assert.ok(Math.abs(exactHouseEdge({ ...rules, h17: true }) - base - opt.h17.engine[6]) < 0.0001);
  assert.ok(Math.abs(exactHouseEdge({ ...rules, payout: 1.2 }) - base - opt['pays-6-5'].engine[6]) < 0.0001);
});
