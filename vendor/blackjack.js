// Exact composition-dependent expected values for blackjack decisions.
// Copied unchanged from github.com/Roadplaslicer/blackjack-calculator
// (src/blackjack.js at commit 177b5d4, MIT). Used only by tools/ and tests.
// Runs unchanged in Node (ES module) and in the browser.
//
// Cards are ranks 1..10: 1 is the ace, 10 is any ten-value card.
// Every EV is in units of the initial bet. With an ace or a ten up the
// dealer peeks, and the values are conditioned on the dealer not holding
// blackjack, the moment at which the player actually decides.

export const DEFAULT_RULES = Object.freeze({
  decks: 6,
  hitSoft17: false,      // H17 when true, S17 when false
  doubleAfterSplit: true,
  doubleOn: 'any',       // 'any' | '9-11' | '10-11' (hard totals of two cards)
  maxSplitHands: 4,      // 2, 3 or 4
  resplitAces: false,
  hitSplitAces: false,
  alwaysResplit: false,  // true resplits every pair card; Wizard of Odds Appendix 9 split values match this
  lateSurrender: false,
  blackjackPays: 1.5,    // 1.5 for 3:2, 1.2 for 6:5
});

const BUST = 5; // index in dealer outcome arrays: 17, 18, 19, 20, 21, bust
// Dealer draws are memoised by the multiset of drawn cards, 4 bits per rank.
// 16 ** 9 is past 32 bits, so this uses plain numbers, not bit shifts.
const RANK_CODE = Array.from({ length: 11 }, (_, c) => (c ? 16 ** (c - 1) : 0));

export function parseCard(c) {
  if (typeof c === 'number') {
    if (Number.isInteger(c) && c >= 1 && c <= 11) return c === 11 ? 1 : c;
    throw new Error(`bad card: ${c}`);
  }
  const s = String(c).trim().toUpperCase();
  if (s === 'A') return 1;
  if (['T', 'J', 'Q', 'K', '10'].includes(s)) return 10;
  const n = Number(s);
  if (Number.isInteger(n) && n >= 2 && n <= 9) return n;
  throw new Error(`bad card: ${c}`);
}

export function fullShoe(decks) {
  if (!Number.isInteger(decks) || decks < 1 || decks > 8) throw new Error('decks must be 1..8');
  const s = new Array(11).fill(4 * decks);
  s[0] = 0;
  s[10] = 16 * decks;
  return s;
}

function shoeTotal(s) {
  let t = 0;
  for (let i = 1; i <= 10; i++) t += s[i];
  return t;
}

function handValue(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { t += c; if (c === 1) aces++; }
  const soft = aces > 0 && t + 10 <= 21;
  return { total: soft ? t + 10 : t, soft };
}

// Adds one card to a (hard sum, has ace) pair and returns [best total, soft].
function addCard(hard, hasAce, c) {
  const h = hard + c;
  const a = hasAce || c === 1;
  return a && h + 10 <= 21 ? [h + 10, true, h, a] : [h, false, h, a];
}

function normRules(rules) {
  const r = { ...DEFAULT_RULES, ...(rules || {}) };
  if (![2, 3, 4].includes(r.maxSplitHands)) throw new Error('maxSplitHands must be 2, 3 or 4');
  if (!['any', '9-11', '10-11'].includes(r.doubleOn)) throw new Error("doubleOn must be 'any', '9-11' or '10-11'");
  return r;
}

// One Calculator per rule set keeps its dealer cache between calls.
export class Calculator {
  constructor(rules) {
    this.rules = normRules(rules);
    this.dealerCache = new Map();
  }

  // Card the dealer cannot have in the hole once the peek showed no blackjack.
  bjCard(up) {
    if (up === 1) return 10;
    if (up === 10) return 1;
    return 0;
  }

  // P(no dealer blackjack | shoe) for upcard `up`.
  noBJ(shoe, up) {
    const b = this.bjCard(up);
    return b ? 1 - shoe[b] / shoeTotal(shoe) : 1;
  }

  // Dealer final totals [17,18,19,20,21,bust], weighted by P(no blackjack).
  // The weights sum to noBJ(shoe, up).
  dealer(shoe, up) {
    const key = up + '|' + shoe.join(',');
    let d = this.dealerCache.get(key);
    if (d) return d;
    if (this.dealerCache.size > 400000) this.dealerCache.clear();
    const h17 = this.rules.hitSoft17;
    const s = shoe.slice();
    let n = shoeTotal(s);
    const memo = new Map();
    let code = 0; // multiset of drawn cards, 4 bits per rank

    const rec = (hard, hasAce) => {
      const soft = hasAce && hard + 10 <= 21;
      const tot = soft ? hard + 10 : hard;
      const out = [0, 0, 0, 0, 0, 0];
      if (tot > 21) { out[BUST] = 1; return out; }
      if (tot > 17 || (tot === 17 && !(soft && h17))) { out[tot - 17] = 1; return out; }
      const m = memo.get(code);
      if (m) return m;
      for (let c = 1; c <= 10; c++) {
        if (!s[c]) continue;
        const p = s[c] / n;
        s[c]--; n--; code += RANK_CODE[c];
        const r = rec(hard + c, hasAce || c === 1);
        s[c]++; n++; code -= RANK_CODE[c];
        for (let i = 0; i < 6; i++) out[i] += p * r[i];
      }
      memo.set(code, out);
      return out;
    };

    d = [0, 0, 0, 0, 0, 0];
    const b = this.bjCard(up);
    for (let c = 1; c <= 10; c++) {
      if (!s[c] || c === b) continue;
      const p = s[c] / n;
      s[c]--; n--; code = RANK_CODE[c];
      const r = rec(up + c, up === 1 || c === 1);
      s[c]++; n++;
      for (let i = 0; i < 6; i++) d[i] += p * r[i];
    }
    this.dealerCache.set(key, d);
    return d;
  }

  // Weighted EV of standing on `total` (bust totals lose).
  standW(total, shoe, up) {
    if (total > 21) return -this.noBJ(shoe, up);
    const d = this.dealer(shoe, up);
    let ev = d[BUST];
    for (let t = 17; t <= 21; t++) {
      if (total > t) ev += d[t - 17];
      else if (total < t) ev -= d[t - 17];
    }
    return ev;
  }

  canDouble(total, soft) {
    const r = this.rules.doubleOn;
    if (r === 'any') return true;
    if (soft) return false;
    return r === '9-11' ? total >= 9 && total <= 11 : total >= 10 && total <= 11;
  }

  // Weighted EV of hitting once and then playing on by hit or stand,
  // each later decision made on the exact remaining shoe.
  hitW(hard, hasAce, shoe, up, memo) {
    const key = hard + (hasAce ? 'a' : 'h') + shoe.join(',');
    const m = memo.get(key);
    if (m !== undefined) return m;
    const n = shoeTotal(shoe);
    let ev = 0;
    for (let c = 1; c <= 10; c++) {
      if (!shoe[c]) continue;
      const p = shoe[c] / n;
      shoe[c]--;
      const [tot, , h, a] = addCard(hard, hasAce, c);
      let v;
      if (tot > 21) v = -this.noBJ(shoe, up);
      else {
        v = this.standW(tot, shoe, up);
        if (tot < 21) v = Math.max(v, this.hitW(h, a, shoe, up, memo));
      }
      shoe[c]++;
      ev += p * v;
    }
    memo.set(key, ev);
    return ev;
  }

  doubleW(hard, hasAce, shoe, up) {
    const n = shoeTotal(shoe);
    let ev = 0;
    for (let c = 1; c <= 10; c++) {
      if (!shoe[c]) continue;
      const p = shoe[c] / n;
      shoe[c]--;
      const [tot] = addCard(hard, hasAce, c);
      ev += p * 2 * this.standW(tot, shoe, up);
      shoe[c]++;
    }
    return ev;
  }

  // Best weighted EV of a two-card hand after a split (no further split here).
  splitHandW(p, c, shoe, up, memo) {
    const hard = p + c;
    const hasAce = p === 1 || c === 1;
    const [tot] = addCard(p, p === 1, c);
    if (p === 1 && !this.rules.hitSplitAces) return this.standW(tot, shoe, up);
    let v = this.standW(tot, shoe, up);
    if (tot < 21) v = Math.max(v, this.hitW(hard, hasAce, shoe, up, memo));
    if (this.rules.doubleAfterSplit && this.canDouble(tot, tot !== hard)) {
      v = Math.max(v, this.doubleW(hard, hasAce, shoe, up));
    }
    return v;
  }

  // Split EV. Like Wizard of Odds Appendix 9, each split hand sees the shoe
  // minus the pair cards dealt so far, not the other cards of other hands.
  splitW(p, shoe, up) {
    const r = this.rules;
    const H = p === 1 && !r.resplitAces ? 2 : r.maxSplitHands;
    const terms = []; // per extra pair cards removed: [pP, A(r), B(r)]
    const term = (k) => {
      if (terms[k]) return terms[k];
      const s = shoe.slice();
      s[p] -= k;
      const n = shoeTotal(s);
      const memo = new Map();
      let A = 0;
      for (let c = 1; c <= 10; c++) {
        if (c === p || !s[c]) continue;
        s[c]--;
        A += (s[c] + 1) / n * this.splitHandW(p, c, s, up, memo);
        s[c]++;
      }
      const pP = s[p] / n;
      let B = 0;
      if (pP > 0) {
        s[p]--;
        B = this.splitHandW(p, p, s, up, memo);
      }
      return (terms[k] = { pP, A, B });
    };
    const f = (q, h, k) => {
      if (q === 0) return 0;
      const { pP, A, B } = term(k);
      let v = A + (1 - pP) * f(q - 1, h, k);
      if (pP > 0) {
        // A pair card on a split hand: keep it as a hand or resplit,
        // whichever is worth more (resplitting is never forced).
        let keep = B + f(q - 1, h, k + 1);
        if (h < H) keep = r.alwaysResplit ? f(q + 1, h + 1, k + 1) : Math.max(keep, f(q + 1, h + 1, k + 1));
        v += pP * keep;
      }
      return v;
    };
    return f(2, 2, 0);
  }

  // Main entry: EV of every legal action for a hand against an upcard.
  evaluate(playerCards, dealerUp, opts = {}) {
    const player = playerCards.map(parseCard);
    const up = parseCard(dealerUp);
    if (player.length < 2) throw new Error('need at least two player cards');
    const shoe = opts.shoe ? opts.shoe.slice() : fullShoe(this.rules.decks);
    for (const c of [...player, up, ...(opts.removed || []).map(parseCard)]) {
      if (shoe[c] <= 0) throw new Error(`no ${c === 1 ? 'ace' : c} left in the shoe`);
      shoe[c]--;
    }
    const { total, soft } = handValue(player);
    const hard = player.reduce((a, b) => a + b, 0);
    const hasAce = player.includes(1);
    const N0 = this.noBJ(shoe, up);
    const two = player.length === 2;
    const res = {
      player: player.slice(), dealer: up, total, soft,
      pDealerBlackjack: 1 - N0,
      actions: {},
    };
    if (total > 21) { res.actions.bust = -1; res.best = 'bust'; return res; }
    if (two && total === 21) {
      res.blackjack = true;
      res.actions.stand = this.rules.blackjackPays;
      res.best = 'stand';
      return res;
    }
    const memo = new Map();
    const a = res.actions;
    a.stand = this.standW(total, shoe, up) / N0;
    if (total < 21) a.hit = this.hitW(hard, hasAce, shoe, up, memo) / N0;
    if (two && this.canDouble(total, soft)) a.double = this.doubleW(hard, hasAce, shoe, up) / N0;
    if (two && player[0] === player[1]) a.split = this.splitW(player[0], shoe, up) / N0;
    if (two && this.rules.lateSurrender) a.surrender = -0.5;
    res.best = Object.keys(a).reduce((x, y) => (a[y] > a[x] ? y : x));
    res.dealerOutcomes = this.dealerOutcomes(up, shoe);
    return res;
  }

  // Dealer final-total probabilities given no blackjack, for display.
  dealerOutcomes(up, shoe) {
    const d = this.dealer(shoe, up);
    const n = d.reduce((x, y) => x + y, 0);
    return { 17: d[0] / n, 18: d[1] / n, 19: d[2] / n, 20: d[3] / n, 21: d[4] / n, bust: d[5] / n };
  }
}

// Convenience wrapper: evaluate(['A', 7], 9, { decks: 6, hitSoft17: false })
export function evaluate(playerCards, dealerUp, rules = {}, opts = {}) {
  return new Calculator(rules).evaluate(playerCards, dealerUp, opts);
}
