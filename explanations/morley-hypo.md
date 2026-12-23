---
game: Dots on a small circle each add a new curve that touches the one before it, and all the curves are drawn together.
howToPlay: Drag the dots round the small circle, or focus one and use the arrow keys. Pick how many dots (Turns) and how pointy the biggest curve is (Cusps).
---

Frank Morley studied a whole family of curves that touch one another. The applet shows the family: a pointed curve, then smaller, simpler curves that each touch the one before, ending in a straight line.

## One curve and its turns

A [hypocycloid](wiki:Hypocycloid) with `n + 1` cusps is the curve

> `(n − 1)x = n t − 1/tⁿ`, with `|t| = 1`.

Here `x` and `t` are [complex numbers](wiki:Complex_number), and Morley calls a point `t` on the unit circle a *turn*. Each dot on the small circle is a turn. The grey curve is this one, with the Cusps you chose (`n + 1`).

## Each turn makes a curve that touches the last

Pick a turn `t₁`. The curve `(n − 1)x = t₁ + (n − 1)t − 1/(t₁tⁿ⁻¹)` has one cusp fewer. It passes through the same point as the grey curve when `t = t₁`, and its direction there differs only by a real factor. In general, a curve that has kept `j` turns, with `m = n − j`, is

> `(n − 1)x = S + m t − 1/(P tᵐ)`, where `S` is the sum and `P` the product of the kept turns.

It has `m + 1` cusps, they are where `P tᵐ⁺¹ = −1`, and each cusp lies on the curve drawn before it. Adding a turn `τ` gives a curve through the same point at `t = τ`, with direction changed by the real factor `(m − 1)/m`. The order of the turns does not matter. The logic test confirmed all of this numerically, for 3 to 8 as `n`.

## What the applet draws

With `k` turns the applet draws the curve for every way of keeping some of them, `2ᵏ` in all, coloured by how many turns are kept: grey for none, magenta for one, red for two, blue for three, dark grey for four, olive for five. Each kept turn takes one cusp away, and two cusps is a straight line segment, so more turns would leave less than a line: that is why Cusps 4 allows only two turns, Cusps 5 three, Cusps 6 four, and Cusps 7 to 9 the five dots the applet has. With all but one turn kept, the lines for the different choices of the free turn pass through one point, `S − 1/P`, which Morley calls the penosculant point (tested for `n` from 3 to 8).

## Beyond the applet

The cut-the-knot page goes on: with `n + 1` turns those penosculant points lie on a circle; with `n + 2` turns the `n + 2` circles share the point `S + P`; with `n + 3` turns those points lie on one line segment. The test confirmed each of these. After that the page says `n + 4` turns give tangents of a three-cusped [deltoid](wiki:Deltoid_curve), `n + 5` an asteroid, and so on until `2n + 2` turns give &ldquo;the original hypocycloid with `n` cusps&rdquo;. That last number looks like a slip: by the page's own count (3 cusps at `n + 4`, 4 at `n + 5`) it would be `n + 1` cusps at `2n + 2` turns, the same as the original curve, which has `n + 1`. The applet draws none of this, and the test did not go past `n + 3` turns.

Two small differences from the applet: it started each new dot at a random place, but here each dot has a fixed starting place, so a picture can be reproduced; and it drew the curves with whole-pixel lines, while here they are smooth.

:::tip
Try Cusps 9 with five turns, then drag one dot and watch which curves move. Which curves do not change at all?
:::
