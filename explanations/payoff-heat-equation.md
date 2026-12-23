---
game: "An option's value on its last day has a sharp corner. Watch it round off as more time is left, exactly the way heat spreads out from a hot edge."
howToPlay: Slide the time left, or press Play, and compare the curve, the dots and the bell curve below.
---

In the article, the riskless hedge leads to a [partial differential equation](wiki:Black%E2%80%93Scholes_equation) for the option's value `V(t, S)`. Hold `&Delta; = &part;V/&part;S` shares against one option sold. Itô's lemma shows that the random part and the growth rate `&mu;` both cancel. Riskless means earning the bank's rate `r`:

> `&part;V/&part;t + rS &part;V/&part;S + &frac12;&sigma;&sup2;S&sup2; &part;&sup2;V/&part;S&sup2; = rV`

On the last day the value is the payoff, `max(S &minus; K, 0)`.

## Changing variables

Measure time backwards, `&tau; = T &minus; t`. Use the log price, shifted to follow the bank rate, `x = ln S + (r &minus; &sigma;&sup2;/2)&tau;`. And take out the discounting, `V = e<sup>&minus;r&tau;</sup> w`. Every extra term cancels and what is left is the [heat equation](wiki:Heat_equation):

> `&part;w/&part;&tau; = &frac12;&sigma;&sup2; &part;&sup2;w/&part;x&sup2;,&nbsp;&nbsp; w(0, x) = max(e<sup>x</sup> &minus; K, 0)`

The payoff plays the part of the starting temperature, and the time left is how long the heat has had to spread. The dots on the graph come from solving this equation by brute force on a grid, then changing back to dollars. They sit on the formula's curve.

## Spreading with a bell curve

The heat equation's solution averages the starting temperature with a bell curve of variance `&sigma;&sup2;&tau;`, the [heat kernel](wiki:Heat_kernel). Averaging the payoff that way and completing the square gives the formula of the next page. The part of the bell curve above the strike is `N(d<sub>2</sub>)`, the risk-neutral chance that the option ends up being used. The logic test checked the formula against the equation, the change of variables, the heat-kernel average and the brute-force solution.

:::tip
Raise the volatility: the corner rounds off faster, just as heat spreads faster in a better conductor.
:::
