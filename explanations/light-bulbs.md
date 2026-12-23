---
game: Lit bulbs blink around a ring as an unseen visitor flips one bulb and hops to the next.
howToPlay: Press Perform to watch the steps. Drag the green and blue markers, or use their arrow keys, to choose where the visitor stands and which bulb it flips; change the numbers and press Reset for a new ring.
---

The applet is a tiny machine on a ring of bulbs. The linked cut-the-knot page is the famous story about 100 prisoners and one light bulb; its numbers are worth checking, and one of them does not survive the check.

## One step of the machine

All bulbs start lit. If the bulb under the green arrow is lit, the visitor flips the bulb under the blue arrow, which is `d` places ahead. Then the green arrow jumps `k + 1` places, where `k` is the Skip box. Every place is read [modulo](wiki:Modular_arithmetic) the number of bulbs, so the last bulb is followed by the first. The applet's own "Look ahead" and "Skip" boxes set `d` and `k`; changing either one resets the bulbs.

## Why the pattern must repeat

Position and lit/dark states are all the machine knows. With `n` bulbs there are at most `n · 2^n` different states, so the sequence of pictures must eventually come back to a picture it has shown before: it is a [permutation](wiki:Permutation) of that finite set. With Look ahead 1 and Skip 0 you can watch the simplest case: for an even number of bulbs the lit and dark bulbs settle into an alternating [parity](wiki:Parity_(mathematics)) pattern for a while, before the flips travel around the ring. The logic test follows every state for up to five bulbs and checks that each orbit closes.

## The prisoners' expected wait

The article says that a leader named Alice counts the first visits of the other prisoners and prints `E(T) = n² − n/(n−1) − a` with `a = Σ 1/c²` from `c = 2` to `n`, then claims `9935.5` days (26.2 years) for `n = 100`. The formula actually gives about `9998.35` days, roughly 27.4 years. The printed number comes out only if that sum is multiplied by `n`, and 9935.5 days is about 27.2 years, not 26.2. So the formula and the number in the article disagree; the test keeps both values and shows the mismatch. The closed form is the sum of a geometric-[value](wiki:Expected_value) calculation, which the article derives with Bayes' rule.

## How sure, and how soon?

The article's other claim is a recursion: `P(c,d) = P(c−1,d−1)(1−(c−1)/n) + P(c,d−1)(c/n)`, starting with `P(1,1) = 1`. Carrying it out for 100 prisoners confirms the four printed landmarks: the chance of success reaches 0.999 on day 1146, 0.9999 on day 1375, 0.99999 on day 1604 and 0.999999 on day 1833, and not on the day before each of them. This is a [probability](wiki:Probability) of finishing, not an expectation, which is why the days are so much shorter than 9935.5.

The live cut-the-knot page is an article and embeds no Java applet; a Wayback check of its 2007 capture shows the same. The simulation here follows the LightBulbs bytecode, and the applet's own "Shapes of Constant Width" info string is a leftover from a sibling applet.

:::tip
Try Look ahead 1, Skip 0 with six bulbs, then change Skip to 1: how does the pattern of lit bulbs change, and can you find a setting that never flips a second bulb?
:::
