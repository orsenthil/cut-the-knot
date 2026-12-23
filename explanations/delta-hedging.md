---
game: You sold an option that will cost you money if the stock rises. Hold shares to protect yourself, adjusting them every day for a month, so that whatever happens you end up close to even.
howToPlay: Set your shares with the buttons, then press Next day. After 20 days, see how close to zero you ended, compared with the computer.
---

The whole Black&ndash;Scholes argument rests on one trade. Sell an option, hold `&Delta;` shares, and the risk disappears. This game asks you to do it for real. You sell a one-month call with strike $100 on a $100 stock with 30% volatility, and the bank pays 5%.

## Hold delta

The call's value moves by about `&Delta; = N(d<sub>1</sub>)` dollars for each dollar the stock moves. Holding `&Delta;` shares cancels those moves. As the stock and the time left change, so does `&Delta;`, so the hedge must be adjusted: buy when the stock rises, sell when it falls. Turn on Show delta to see the value the formula gives. Or work it out: delta is near 1 when the call is sure to be used, near 0 when it is sure not to be, and about one half at the strike.

## Why the price is fair

The premium you collected is exactly what this hedging costs on average. That is why the [delta-neutral](wiki:Delta_neutral) seller ends near zero, whether the stock soars or sinks. The stock in this game drifts up at 8% a year, but the hedge doesn't care: only volatility matters. Without a hedge, the result swings by several dollars, and a big rise costs you dearly.

## Why not exactly zero?

The formula assumes the hedge is adjusted continuously. Adjusting once a day leaves a small error, larger on days when the stock jumps near the strike, where gamma is largest. The logic test ran 2,000 months. The daily delta hedge averaged almost zero with a spread of about 65 cents, against several dollars unhedged, and adjusting four times as often halved the spread. That is why the game compares you with the computer's own daily delta hedge.

:::tip
Play one month without hedging at all, then one following delta. Which would you rather be paid to do?
:::
