// Additive blackjack house edge estimate. Take the exact house edge of the
// base rules for the chosen number of decks and add the effect of every
// rule that differs from the base, also measured at that deck count.
// Runs in Node and in the browser; the table is data/rule-effects.json.

export const DEFAULT_RULES = Object.freeze({
  decks: 6,
  h17: false,
  das: true,
  doubleOn: 'any',
  splitHands: 4,
  resplitAces: false,
  hitSplitAces: false,
  surrender: 'none',
  payout: 1.5,
  enhc: false,
});

export function estimate(table, rules = {}) {
  const r = { ...DEFAULT_RULES, ...rules };
  const d = String(r.decks);
  if (!table.decks.includes(r.decks)) throw new Error(`no rule effect for decks = ${r.decks}`);
  const base = table.base.engine[d];
  const parts = [];
  for (const [field, baseValue] of Object.entries(table.base.rules)) {
    if (r[field] === baseValue) continue;
    const row = table.options.find((o) => o.field === field && o.value === r[field]);
    if (!row) throw new Error(`no rule effect for ${field} = ${JSON.stringify(r[field])}`);
    const effect = row.engine ? row.engine[d] : row.wooCalculator[d];
    parts.push({ id: row.id, label: row.label, effect, source: row.engine ? 'engine' : 'wizard-of-odds' });
  }
  const houseEdge = parts.reduce((s, p) => s + p.effect, base);
  return { base, parts, houseEdge };
}

// Expected loss: house edge (per initial bet) times the initial bets placed.
export function expectedLoss(houseEdgePercent, betSize, handsPerHour, hours) {
  return (houseEdgePercent / 100) * betSize * handsPerHour * hours;
}
