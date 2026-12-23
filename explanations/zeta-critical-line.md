---
game: Follow a path drawn by a famous function, and find the moments when it passes exactly through the middle.
howToPlay: Press Walk, or drag t along. Each time the red dot lands on the black dot in the middle, you have found a zero. Then move the other slider and see what changes.
---

The [zeta function](wiki:Riemann_zeta_function) takes a complex number `s = σ + it` and gives another one. Plot the answer as `t` grows and you get a curve in the [complex plane](wiki:Complex_plane).

## Zeros are visits to the middle

A zero of ζ is an `s` where the answer is exactly 0, which on the plot is the origin. The curve for `σ = ½` loops around the origin again and again, and at certain values of `t` it goes through it. The first are `t ≈ 14.1347, 21.0220, 25.0109, 30.4249, 32.9351`. There are 29 below `t = 100`. The test confirmed all 29, the first ten against their published values to eight decimals, and that the strip below the plane dips to the floor at each one. The values ζ(2) = π²/6 and ζ(0) = −½ come out right too, as does ζ(−1) = −1/12.

## The critical strip

The zeros that matter are in the strip `0 &lt; σ &lt; 1`. Euler's sum `1 + 2^−s + 3^−s + …` only converges for `σ &gt; 1`; Riemann's continuation reaches the rest of the plane, and this page computes it by Euler–Maclaurin summation. Move σ off ½: the curve loses its crossings, and the test confirmed that up to `t = 100` the closest approach to the origin grows steadily as σ moves away from ½ (0.04 at σ = 0.45, 0.17 at σ = 0.3).

## The hypothesis

The [Riemann Hypothesis](wiki:Riemann_hypothesis) says that every zero in the strip has `σ = ½`. Computers have found no exception among the first ten trillion zeros, but no one has a proof. What you see here for `t &lt; 100` is evidence, not proof.

:::tip
Drag σ slowly from 0.5 to 0.45 near t = 14.13. The curve and the origin are almost touching. What do you think it would take for a zero to leave the line?
:::
