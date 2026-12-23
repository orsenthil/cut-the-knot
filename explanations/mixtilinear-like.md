---
game: A small circle sits in the corner between a slanted line and a big circle; see how its size depends on two gaps along the middle line.
howToPlay: Drag O, P, Q or R with a mouse or finger, or focus a point and use the arrow keys. Press Check the identity to test the rule.
---

This is a sangaku from a cut-the-knot page about two unrelated circles. Its two Java applets need an old browser plug-in, so the original no longer runs here; the statement and its three proofs were read from the live article. The picture is still worth exploring: move the chord and watch what changes, and what stubbornly does not.

## The exact claim

Let `q` be the radius of the circle in the curved corner `TQV`. The page asks us to prove

> `1/q = 1/PQ + 1/QR`, or equivalently `q = PQ·QR / (PQ + QR) = PQ·QR / PR`.

That is half the [harmonic mean](wiki:Harmonic_mean) of the two gaps `PQ` and `QR`. The logic test checks both forms on 2,757 configurations with the chord inside the circle, and the largest difference between the two sides is below `10<sup>-12</sup>`. The claim holds.

## Why the small circle fits

Put the small circle's centre `M` on the bisector of the angle at `Q`, at distance `q / sin(θ)`, where `θ = ∠NQV = ∠QST`. Then the distance from `M` to the line `QV` is exactly `q`, so the circle touches that line at `G`, with `MG` perpendicular to `QV`.

For the big circle the page uses the [intersecting chords theorem](wiki:Intersecting_chords_theorem): because `CP` is a diameter and `ST` is perpendicular to it at `R`, `SR² = PR·(2r − PR)`. With that and the [Pythagorean theorem](wiki:Pythagorean_theorem) in triangle `OQM`, the algebra collapses to `OM² = (r − q)²`, so `OM = r − q`. The two circles touch at `W`. The logic test checks this and the perpendicularity numerically on the same 2,757 diagrams; the worst gap is about `4·10<sup>-12</sup>`.

One line in the printed solution reads `PQ²·2r·/PR` with a stray dot; read as `PQ²·2r/PR`, the calculation is correct.

## Only the two gaps matter

Notice that `r` cancels. The radius `q` uses only `PQ` and `QR`, so it does not change when the big circle grows or when the chord `ST` slides to another point `S`. The test keeps `P, Q, R` fixed with `PQ = 30` and `QR = 100`, moves `O` through six radii (which moves `S` each time), and finds `q = 300/13` in every case.

## How this differs from the mixtilinear applets

The other mixtilinear pages ask different questions. *Sangakus with a Mixtilinear Circle* claims the touching circle has twice the incircle's radius; *Sangaku with Three Mixtilinear Circles* gives a recipe for the circumscribed circle's diameter from three small ones; *Mixtilinear Concurrence* is about three lines meeting and the centre line `MOI`; *Construction and Properties of Mixtilinear Incircles* states `BE = BF = ac/p`. This applet is only "mixtilinear-like": its circle is tangent to a line and to a circle in a different configuration, and its answer is the reciprocal identity above, the same harmonic-mean form as the separate Harmonic Mean Sangaku page. The small circle is drawn from the formula and the test verifies the tangency the proof promises; dragging a point off the diameter breaks the sangaku's assumptions even though the formula still computes a number.

:::tip
Try moving `Q` close to `P` and watch `q` shrink, then move `O` while keeping `P, Q` and `R` still.
:::
