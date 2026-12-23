---
game: "You sell someone the right to buy a share later at a fixed price. Buy just enough shares that you can't lose or win whatever happens, then work out the fair price to charge."
howToPlay: Move the slider until both rows of the table match, then type the price and press Check.
---

An [option](wiki:Option_(finance)) is the right, but not the duty, to buy (a call) or sell (a put) a share at a fixed price `K`, the strike, on a set day. A call pays `max(S &minus; K, 0)` when the share ends at `S`. What should it cost today? This page is the first step of the derivation in David Alvarez Rosa's article.

## Hedging away the risk

Sell one option and buy `&Delta;` shares. If the share goes from `S` to `S<sub>u</sub>` or `S<sub>d</sub>` and the option pays `C<sub>u</sub>` or `C<sub>d</sub>`, the two outcomes match exactly when

> `&Delta; = (C<sub>u</sub> &minus; C<sub>d</sub>) / (S<sub>u</sub> &minus; S<sub>d</sub>)`

In the article's example, a $100 share goes to $110 or $90, and the call at $100 pays $10 or $0. Then `&Delta; = 1/2`, and you hold $45 either way. This &Delta; is the *delta* of the option.

## No free lunch

A portfolio with no risk must grow exactly like money in the bank. Otherwise someone could borrow to buy it, or sell it to lend, and profit for certain: an [arbitrage](wiki:Arbitrage). So today the portfolio is worth its sure value tomorrow divided by `1 + r`, and the option costs `&Delta;S &minus; (sure value)/(1 + r)`. That is $5 in the article's example, and $7.14 if the bank pays 5%.

## The chance does not matter

Move the chance slider: the average payoff changes, but the price does not. The price is still an average, though, taken with a made-up chance `q = ((1 + r)S &minus; S<sub>d</sub>)/(S<sub>u</sub> &minus; S<sub>d</sub>)`, the risk-neutral probability. The logic test checked every puzzle both ways, and checked that any other price hands someone a riskless profit. The same is true in the Black&ndash;Scholes formula: the stock's expected growth `&mu;` drops out completely.

:::tip
Try the put: you need a negative number of shares, selling short.
:::
