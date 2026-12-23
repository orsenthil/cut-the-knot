---
game: "Change the numbers and watch the curve move: this is a picture to play with, with nothing to win."
howToPlay: Click the right half of a number to make it bigger, or the left half to make it smaller. Drag a number to change it faster, or use the arrow keys.
---

The curve is the graph of `P(x) = c₀ + c₁x + c₂x² + … + c<sub>d</sub>x<sup>d</sup>`. Every number in the picture can be changed: the coefficients, the degree `d`, and the four bounds of the window. The page's own rule is that a click to the right of a number's middle line raises it and a click to the left lowers it, and the test checks that rule at the middle line and on both sides, for every pixel of a number's box.

## The degree decides the ends

Far from zero the leading term wins: `P(x) ≈ c<sub>d</sub>x<sup>d</sup>`. When `d` is odd the two ends of the curve go opposite ways, so it must cross the horizontal axis somewhere: that is the [intermediate value theorem](wiki:Intermediate_value_theorem). When `d` is even both ends go the same way, up when `c<sub>d</sub> &gt; 0`, and the curve may never cross at all: `x² + 1` stays above the axis. Change the degree and the sign of the leading coefficient and watch which of these happens.

## Each coefficient has a job

`c₀` is the height where the curve meets the vertical axis, since `P(0) = c₀`. The leading coefficient `c<sub>d</sub>` stretches the graph vertically and its sign flips it over. The middle coefficients bend it near zero. The applet evaluates `P` with [Horner's method](wiki:Horner%27s_method): start with `v = c<sub>d</sub>`, then repeat `v = v·x + c<sub>d−1</sub>` down to `c₀`. That is `d` multiplications instead of all the powers. The test compared it with the plain power sum for every coefficient list from −5 to 5 up to degree 4, and from degree 5 to 10 for every list whose coefficients are −5, 0 or 5 (all `3¹¹` of them at degree 10).

## Crossings are roots

A place where the curve crosses the axis is a root, `P(x) = 0`. A [polynomial](wiki:Polynomial) of degree `d` has at most `d` roots counted with multiplicity, and at a root of even multiplicity the curve touches the axis and turns back instead of crossing. The picture is sampled every 4 pixels and the points are joined; a segment whose end is more than 30000 pixels from the axis is dropped, which is why a steep curve can break into pieces. Making a lower bound larger than an upper one flips the picture, and making them equal leaves nothing to draw: the test checks both.

:::tip
Set the degree to 2, make the leading coefficient positive, and raise `c₀`: at some height the curve stops crossing the axis. Can you predict that height before you get there?
:::
