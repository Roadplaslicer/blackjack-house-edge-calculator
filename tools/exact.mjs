// Exact whole-game house edge for one rule set, using the recursive engine
// in vendor/blackjack.js. Every starting hand and upcard off a fresh shoe is
// weighted by its probability and played by the best composition-dependent
// action. Returns the house edge in percent (positive favours the house).
import { Calculator, fullShoe } from '../vendor/blackjack.js';

// Rule options in this repo -> options of the engine.
export function engineRules(rules) {
  return {
    decks: rules.decks,
    hitSoft17: rules.h17,
    doubleAfterSplit: rules.das,
    doubleOn: rules.doubleOn,
    maxSplitHands: rules.splitHands,
    resplitAces: rules.resplitAces,
    hitSplitAces: rules.hitSplitAces,
    lateSurrender: rules.surrender === 'late',
    blackjackPays: rules.payout,
    // The Wizard of Odds tables resplit every pair card; matching that keeps
    // the base figure on their published number.
    alwaysResplit: true,
  };
}

export function exactHouseEdge(rules) {
  const calc = new Calculator(engineRules(rules));
  const shoe = fullShoe(calc.rules.decks);
  const n = shoe.reduce((a, b) => a + b, 0);
  let ev = 0;
  for (let a = 1; a <= 10; a++) {
    for (let b = a; b <= 10; b++) {
      for (let u = 1; u <= 10; u++) {
        const s = shoe.slice();
        let p = s[a] / n; s[a]--;
        p *= s[b] / (n - 1); s[b]--;
        if (a !== b) p *= 2;
        p *= s[u] / (n - 2); s[u]--;
        const e = calc.evaluate([a, b], u);
        const pbj = e.pDealerBlackjack;
        if (e.blackjack) ev += p * (1 - pbj) * calc.rules.blackjackPays;
        else ev += p * (-pbj + (1 - pbj) * e.actions[e.best]);
      }
    }
  }
  return -ev * 100;
}
