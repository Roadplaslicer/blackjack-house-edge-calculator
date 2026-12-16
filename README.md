# Blackjack House Edge Calculator

A blackjack house edge calculator that works from the rules printed on the table, such as the number of decks, soft 17, doubling, splits, surrender, the blackjack payout and the hole card. Six decks with S17, double after split and a 3:2 blackjack give the house 0.40%; switch to H17 and 6:5 and it becomes 1.97%.

![Blackjack house edge calculator: rule effects stacking up into one house edge](assets/banner.webp)

The estimate starts from the exact house edge of a base game and adds one effect per rule that differs. Every effect in `data/rule-effects.json` was computed with the recursive engine of our [blackjack calculator](https://github.com/Roadplaslicer/blackjack-calculator), for each deck count separately, and compared with the two tables Wizard of Odds publishes. `index.html` is the web calculator and runs on GitHub Pages without a build step.

18+. A house edge is a long-run average cost, and no table rule or betting pattern turns it into a profit. If gambling stops being fun, [Gambling Therapy](https://www.gamblingtherapy.org/) offers free, confidential support.

Updated 16 December 2026.

## Rule effects table

Effects are in percentage points of house edge. A plus sign means the rule costs the player. The base game is the one Wizard of Odds uses in Blackjack Appendix 9. The dealer stands on soft 17 and peeks for blackjack, you may double on any two cards and after a split, resplit to four hands and split aces once with one card each, there is no surrender, and a blackjack pays 3:2.

| Rule | 1 deck | 2 decks | 6 decks | 8 decks | WoO calculator, 8 decks | WoO rule table |
|---|---|---|---|---|---|---|
| Base edge (S17, DAS, 3:2) | −0.184 | 0.178 | 0.403 | 0.430 | | |
| Dealer hits soft 17 (H17) | +0.191 | +0.202 | +0.212 | +0.214 | +0.214 | +0.22 |
| No double after split | +0.141 | +0.143 | +0.142 | +0.142 | +0.141 | +0.14 |
| Double on 9, 10, 11 only | +0.146 | +0.113 | +0.096 | +0.094 | +0.094 | +0.09 |
| Double on 10, 11 only | +0.294 | +0.228 | +0.192 | +0.188 | +0.188 | +0.18 |
| Split to 3 hands | +0.002 | +0.005 | +0.008 | +0.008 | +0.009 | +0.01 |
| No resplitting (2 hands) | +0.029 | +0.044 | +0.054 | +0.055 | +0.055 | +0.10 |
| Resplit aces | −0.031 | −0.053 | −0.069 | −0.071 | −0.070 | −0.08 |
| Draw to split aces | −0.141 | −0.168 | −0.187 | −0.190 | −0.190 | −0.19 |
| Late surrender | −0.022 | −0.051 | −0.073 | −0.076 | −0.076 | −0.07 |
| Blackjack pays 6:5 | +1.395 | +1.373 | +1.360 | +1.358 | +1.358 | +1.39 |
| Blackjack pays 7:5 | +0.465 | +0.458 | +0.453 | +0.453 | | +0.45 |
| Blackjack pays 1:1 | +2.325 | +2.289 | +2.266 | +2.263 | | +2.27 |
| Blackjack pays 2:1 | −2.325 | −2.289 | −2.266 | −2.263 | | −2.27 |
| European no hole card | +0.108 | +0.107 | +0.111 | +0.112 | +0.112 | +0.11 |

The JSON also holds 4 and 5 decks. The first four columns come from our engine, except the no-hole-card row, which the engine does not model; that row is taken from the [Wizard of Odds blackjack house edge calculator](https://wizardofodds.com/games/blackjack/calculator/) for each deck count. The calculator column is the same calculator with only that rule changed from the 8-deck base. The last column is the [Wizard of Odds blackjack rule variations](https://wizardofodds.com/games/blackjack/rule-variations/) table, which gives one figure per rule, also against 8 decks.

The engine and the Wizard of Odds calculator agree to within 0.001 points on every rule. The rule variations table differs in three places.

- **Deck count.** The table lists a single deck at 0.48 points better than eight. The Appendix 9 pages of the same site print whole-game returns of +0.1839% for one deck and −0.4304% for eight, a gap of 0.614 points, and the calculator gives 0.614 too. Two decks show the same pattern: 0.19 in the table, 0.253 from Appendix 9.
- **No resplitting.** The table gives 0.10 points; the calculator and the engine give 0.055.
- **6:5 blackjack.** 1.39 is the single-deck value. With eight decks it is 1.358, and the calculator's own 6:5 adjustment is 1.357984 for eight decks and 1.394773 for one.

The table also splits late surrender into "against a ten" (+0.07) and "against an ace" (+0.00); the row above uses their sum.

## How the estimate is built

```
house edge = base edge for the deck count + sum of the effects of the rules that differ
```

With six decks, H17 and a 6:5 blackjack that is 0.4026 + 0.2125 + 1.3597 = 1.9748%, and the exact engine gives 1.975% for that rule set.

Each effect is measured at its own deck count because rules interact with the shoe. Doubling only on 10 and 11 costs 0.294 points with one deck and 0.188 with eight, because with fewer decks more doubles on 8, 9 and soft hands are worth taking. Late surrender is worth 0.022 points in a single deck and 0.076 in eight. One effect for all deck counts, as in the rule variations table, misses this. Measured against the Wizard of Odds calculator, one set of 8-deck effects puts the median error at 0.040 points and the worst at 0.30; per-deck effects bring that to 0.013 and 0.095.

The engine (`vendor/blackjack.js`, copied unchanged from the blackjack calculator repository, MIT) values every two-card hand against every upcard off a fresh shoe and plays the best composition-dependent action. `tools/exact.mjs` weights the 550 starting situations by probability and adds dealer and player blackjacks. Payout effects touch only player blackjacks the dealer does not match, so `tools/build-effects.mjs` computes them in closed form and a test checks that against a full engine run.

```js
import { readFileSync } from 'node:fs';
import { estimate } from './src/estimate.js';

const table = JSON.parse(readFileSync('data/rule-effects.json', 'utf8'));
const r = estimate(table, { decks: 6, h17: true, payout: 1.2 });
console.log(r.houseEdge.toFixed(3), r.parts.map((p) => `${p.id} ${p.effect}`));
// 1.975 [ 'h17 0.2125', 'pays-6-5 1.3597' ]
```

Rules you leave out keep the defaults: 6 decks, S17, DAS, double on any two cards, split to 4 hands, no resplitting or drawing to aces, no surrender, 3:2, dealer peeks.

## Accuracy versus simulation and exact results

An additive estimate ignores interactions between rules, so the error has to be measured. Three checks do that.

`node tools/check-additive.mjs` runs the exact engine on 26 whole rule sets, the 18 that Appendix 9 publishes plus eight mixes, and compares them with the sum (about 3.5 minutes):

| Rules | Appendix 9 | Exact engine | Estimate | Estimate minus exact |
|---|---|---|---|---|
| 1D S17 DAS | −0.184% | −0.184% | −0.184% | +0.000 |
| 1D H17 no DAS | 0.151% | 0.151% | 0.149% | −0.002 |
| 6D S17 DAS | 0.403% | 0.403% | 0.403% | +0.000 |
| 6D H17 no DAS | 0.760% | 0.760% | 0.757% | −0.003 |
| 6D H17 DAS LS | | 0.527% | 0.542% | +0.016 |
| 6D S17 DAS 6:5 | | 1.762% | 1.762% | +0.000 |
| 1D H17 no DAS D10-11 6:5 | | 1.822% | 1.837% | +0.015 |
| 2D H17 DAS RSA LS | | 0.261% | 0.276% | +0.015 |
| 8D H17 no DAS D9-11 split to 2 | | 0.919% | 0.935% | +0.016 |

The largest gap over all 26 is 0.016 points. The sum overshoots when H17 meets surrender or a doubling limit. Under H17 surrender saves more than it does in the S17 base, because the dealer finishes stronger and more hands are worth giving up.

`node tools/compare-woo-calculator.mjs` downloads the Wizard of Odds calculator page, reads all 3,456 rule combinations in its script, adds the 6:5 variant of each, and compares 6,912 house edges with the estimate:

```
rule sets compared   6912
median gap           0.013 points
95th percentile      0.062 points
largest gap          0.095 points
within 0.05 points   91.6%
dealer peeks only    median 0.011  max 0.089  (3456 rule sets)
```

The worst case is an 8-deck game that changes six rules at once, with H17, no hole card, doubling on 9 to 11 only, no resplits, and resplitting and drawing to split aces.

Monte Carlo is the third check, and the loosest. Our [blackjack simulator in Python](https://github.com/Roadplaslicer/blackjack-simulator) dealt 10 million rounds per rule set with total-dependent basic strategy:

| Rules | Simulator, 10M rounds | 95% interval | Estimate |
|---|---|---|---|
| 6D S17 DAS 6:5 | 1.744% | ±0.071 | 1.762% |
| 6D H17 no DAS 6:5 | 2.114% | ±0.070 | 2.117% |
| 6D H17 DAS LS | 0.485% | ±0.071 | 0.542% |
| 1D S17 DAS | −0.166% | ±0.072 | −0.184% |

All four estimates sit inside the simulated intervals. The engine plays composition-dependent strategy, which is worth a few thousandths of a point over basic strategy with six decks and a few hundredths with one, so a chart player loses slightly more than these figures. Narrowing a simulation to the 0.016-point gaps above would take tens of billions of rounds.

## Web calculator

`index.html` loads `src/estimate.js` and `data/rule-effects.json` and needs nothing else. Enable GitHub Pages on the repository root, or serve the folder locally:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

Opening the file straight from disk does not work, because browsers block ES modules and `fetch` on `file://`. Pick the rules and the page shows the house edge, one line per rule with its effect, and the expected cost of a session from bet size, hands per hour and hours. The cost is the house edge times initial bets, so doubles and splits are already priced in. A real session swings far around it, since one round has a standard deviation of about 1.15 bets.

The edge assumes you play the right strategy for those rules. Our [blackjack basic strategy chart for 1, 2 and 4 to 8 decks](https://roadplaslicer.github.io/slot-rtp-data/blackjack-chart/?utm_source=github&utm_medium=readme&utm_campaign=Roadplaslicer) has the plays for each rule set, and [blackjack odds of winning, losing and pushing a hand](https://roadplaslicer.github.io/slot-rtp-data/blackjack-odds/?utm_source=github&utm_medium=readme&utm_campaign=Roadplaslicer) shows how that edge splits into results round by round.

## Adding new rules

1. Add an option to the engine in `vendor/blackjack.js`, or port it from upstream, and map it in `engineRules()` in `tools/exact.mjs`.
2. Add a row to `options` in `data/rule-effects.json` with `field`, `value`, `label` and the published figures you compare against, and the field to `base.rules` if it is new.
3. Run `node tools/build-effects.mjs` (about 2 minutes on an Apple M4, one worker per deck count) and `node tools/check-additive.mjs`.
4. Add the select to `index.html` and run `npm test`.

A rule the engine cannot model, such as no hole card, takes a `wooCalculator` object with one value per deck count and a `note`. The estimate then uses those values and the page says so. Early surrender, Charlie rules and bonus payouts are not in the table because the engine does not model them and the published values come without a per-deck breakdown.

`npm test` (Node 18 or newer, no install) runs 12 tests in about 30 seconds. They check the base edge against Appendix 9 to 0.0002 points for every deck count, the 8-deck effects against the Wizard of Odds calculator to 0.001, the payout effects against the closed form, two effects against a fresh engine run, the stored 26-set check, and the arithmetic of the estimate. The GitHub Actions workflow also runs `check-additive.mjs --quick`.

## FAQ

### What is the house edge in blackjack?

The average share of each initial bet the casino keeps over a very long run, with the player using the right strategy. With six decks, dealer standing on soft 17, double after split and a 3:2 blackjack it is 0.40%. With the common H17 and 6:5 rules it is 1.97%. Without a strategy it is several points higher.

### What is the house edge in blackjack with perfect strategy?

Between about −0.18% and 2% for common rules. A single deck with S17 and double after split gives the player 0.18%, which is why such games usually pay 6:5 (1.21% for the house with those rules). Eight decks with S17 and double after split give the house 0.43%.

### How much does 6:5 blackjack cost?

About 1.36 points with six decks and 1.39 with one, more than every other rule in the table combined. A player blackjack comes about once every 21 hands, and 6:5 takes 0.3 of a bet from each one the dealer does not match.

### Does the number of decks change the house edge?

Yes. One deck is 0.61 points better for the player than eight, two decks 0.25 points better. Fewer decks make blackjacks a little more likely and let you profit more from doubles. Above four decks the effect fades, and going from six to eight costs only 0.03 points.

### How does the house have an edge in blackjack if the player can choose?

The player acts first. If you bust, your bet is gone before the dealer plays, so a hand where both of you would bust counts as a loss for you. That one asymmetry is worth more to the house than the 3:2 payout, doubling, splitting and surrender together give back to the player.

## License

Code under MIT, see [LICENSE](LICENSE). `vendor/blackjack.js` comes from [Roadplaslicer/blackjack-calculator](https://github.com/Roadplaslicer/blackjack-calculator), also MIT. The Wizard of Odds figures in the JSON (Appendix 9 base edges, the 8-deck calculator column, the rule variations column and the no-hole-card values) are quoted for comparison with links to their pages; the tables remain theirs. `compare-woo-calculator.mjs` reads the calculator page at run time and stores nothing.
