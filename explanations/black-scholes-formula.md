---
game: "One formula gives the fair price of an option. Change the stock, the strike, the time and how jumpy the stock is, and see what moves the price and what doesn't."
howToPlay: Move the sliders. Press Simulate to check the formula against thousands of random futures.
---

Solving the heat equation of the previous page and changing back to dollars gives the [Black&ndash;Scholes formula](wiki:Black%E2%80%93Scholes_model) for a call:

> <code>C = S&middot;N(d<sub>1</sub>) &minus; K e<sup>&minus;rT</sup>&middot;N(d<sub>2</sub>)
> d<sub>1</sub> = (ln(S/K) + (r + &sigma;&sup2;/2)T) / (&sigma;&radic;T),&nbsp;&nbsp; d<sub>2</sub> = d<sub>1</sub> &minus; &sigma;&radic;T</code>

Here `N` is the area under the standard bell curve.

## Two pieces

`N(d<sub>1</sub>)` is the delta: the number of shares in the hedge, the slope of the red tangent. `N(d<sub>2</sub>)` is the risk-neutral chance that the call is used. So the second piece is the strike, paid with that chance and discounted to today. A put is priced the same way, and the two are tied by [put&ndash;call parity](wiki:Put%E2%80%93call_parity), `C &minus; P = S &minus; K e<sup>&minus;rT</sup>`. Owning a call and selling a put is the same as owning the stock with a debt of `K` due at `T`.

## The Greeks

The table lists the formula's slopes, the [Greeks](wiki:Greeks_(finance)). Delta is the change per dollar of the stock. Gamma is how fast delta itself changes, which is how often a hedge must be adjusted. Vega is the change per point of volatility, theta per day that passes, and rho per point of interest. Volatility always adds value: it widens the spread of outcomes, but the payoff can never go below zero.

## Where is &mu;?

The stock's own growth rate is nowhere in the formula, because the hedge cancelled it. Simulate shows this. Average the payoff over thousands of end prices grown at the bank's rate, and you land on the formula. Grow them at the stock's own rate instead, and you get a different, wrong price. The logic test checked the textbook values ($10.45 call, $5.57 put), parity in 54 cases, every Greek against the price's slope, and 400,000 simulated end prices.

:::tip
Set the strike far above the stock and raise the volatility. Why does a call that will probably expire worthless gain value?
:::
