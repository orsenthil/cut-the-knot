---
game: Watch a stock price wander for a year, a hundred times over. On average it grows, but does the typical stock grow just as fast?
howToPlay: Set how fast the stock grows on average and how wildly it moves, then press New paths and compare the two curves.
---

Black and Scholes model the *returns* of a stock, not its price. In each short time `dt` the price changes by a small fraction with a steady part and a random part:

> `dS / S = &mu; dt + &sigma; dW`

Here `&mu;` is the growth rate, `&sigma;` the volatility, and `dW` a tiny normal shock with variance `dt`: [geometric Brownian motion](wiki:Geometric_Brownian_motion). Many small independent shocks add up to a normal one; that is the [central limit theorem](wiki:Central_limit_theorem).

## Up 10%, down 10%

A stock that rises 10% and then falls 10% ends at 99%, not 100%. Ups and downs of the same size do not cancel: they cost about half the square of their size. Over a year of small moves the cost adds up to `&sigma;&sup2;/2`, and the exact solution is

> `S<sub>T</sub> = S<sub>0</sub> e<sup>(&mu; &minus; &sigma;&sup2;/2)T + &sigma;W<sub>T</sub></sup>`

So the median path grows at `&mu; &minus; &sigma;&sup2;/2`. The average still grows at `&mu;`, because a few huge winners pull it up. The end prices follow a [lognormal](wiki:Log-normal_distribution) curve, skewed to the right.

## Itô's correction

For an ordinary function, a small change `dx` squared is negligible. But `dW` is about `&radic;dt`, so `(dW)&sup2;` is about `dt`, the same size as the steady part. A Taylor expansion must keep that term: this is [Itô's lemma](wiki:It%C3%B4%27s_lemma). Applied to `log S`, it is exactly the `&minus;&sigma;&sup2;/2`. The same term gives the `&frac12;&sigma;&sup2;S&sup2; &part;&sup2;V/&part;S&sup2;` in the Black&ndash;Scholes equation. The logic test simulated 20,000 paths and found the average, the median and the spread where the formulas put them.

:::tip
Set the growth to 0 and the volatility to 80%. The average stays at 100, but where is the typical stock after a year?
:::
