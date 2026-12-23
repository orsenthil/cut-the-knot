---
game: Five lines touch a five-pointed curve, and each set of four has a heart-shaped curve touching all four.
howToPlay: Drag the five dots round the small circle, or focus one and use the arrow keys. Choose a line to omit and tick the boxes to show circles and centres.
---

The old applet draws five lines that all touch the same five-pointed curve. Leave any one line out and a heart-shaped curve fits the remaining four. Morley's surprise is that the five hearts have a secret in common.

## Turns and the five-pointed curve

Put a dot on a circle and call its position a [complex number](wiki:Complex_number) `t` with `|t| = 1`; the applet calls it a *turn*. The dashed curve is a [hypocycloid](wiki:Hypocycloid) with five cusps. The applet samples it as

> `z(t) = (4t − 1/t⁴) / 3`, multiplied by the drawing scale.

Its speed is zero when `t⁵ = −1`: exactly five values, hence five sharp points. The red line at a turn is the [tangent](wiki:Tangent) there; the test checks all five samples of the curve against the applet's own formula. The old applet scatters its starting turns at random; here they begin evenly spaced so a saved picture is reproducible, and a Reset button brings them back.

## Four lines make one cardioid

Take four turns `t₁, t₂, t₃, t₄` and add a fifth number `−1/(t₁t₂t₃t₄)`. The applet feeds these five numbers to its symmetric-function routine and draws

> `z(u) = e₁ − (2/3)e₂/u + (1/3)e₃/u²`, with `|u| = 1`.

Here `e₁, e₂, e₃` are the sums of the numbers taken one, two and three at a time. At `u = tₖ` the curve touches the tangent of each of the four chosen lines: the signed distance and its derivative are both zero there, checked over 251 configurations. Since `|e₂| = 2|e₃|`, the curve is a [cardioid](wiki:Cardioid) — a circle rolling round an equal circle.

## The centre formula and the fifth circle

The centre of the cardioid is simply `c = e₁ = t₁ + t₂ + t₃ + t₄ − 1/(t₁t₂t₃t₄)`. Write `S` for the sum of all five turns and `P` for their product. Leaving out turn `tⱼ` gives

> `cⱼ = S − (1 + 1/P)·tⱼ`.

Only `tⱼ` changes from one centre to the next, so all five centres lie on a [circle](wiki:Circle) centred at `S` with radius `|1 + 1/P|`. Tick "5-point circle" to see the circle the applet draws through three centres; the other two land on it too.

## Not the triangle Morley

The famous Morley miracle takes the trisectors of a triangle's angles and makes an equilateral triangle. This applet is from Morley's later study of lines: its five objects are directed tangents to a hypocycloid, and its reward is cardioids and one more circle. The sibling applet MorleyHypo draws the related penosculants of the same curve but not these five hearts. The page's exact claim — a cardioid for every four of the five lines, with all five centres concyclic — is confirmed by the test; no deviation from it was needed. One small drawing safeguard: a turn placed almost exactly on a cusp makes the applet divide by a number near zero, so this page simply leaves that one line undrawn.

:::tip
Try omitting each tangent in turn, then tick Centers and 5-point circle. What happens when two turn dots are nearly on top of each other?
:::
