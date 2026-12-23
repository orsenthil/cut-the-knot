---
game: Move one point around a circle and watch one corner of a triangle stay exactly the same size; there is nothing to win or lose.
howToPlay: Drag the blue point, or focus it and press the arrow keys (Shift for bigger steps). Tick the boxes to show names, matching sides, angles or a hint, and press Fresh picture to start again.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Projective45.shtml) still embeds the Java applet this port follows. It asks why a corner of a triangle made from three lengths on its hypotenuse is always 45°, however the moving point is placed. The logic test checked every claim below on more than 5,000 positions around the whole circle; none of them failed.

## The premise the picture builds

The circle has `MN` as a diameter and the point `P` rides on it. By [Thales' theorem](wiki:Thales%27_theorem), the angle `MPN` is always 90°. The applet chooses the ends of the hypotenuse so that `BM = PM` and `CN = PN`. Therefore

> `BM² + CN² = PM² + PN² = MN².`

That is exactly the [Pythagorean](wiki:Pythagorean_theorem) condition the page states. The test measured the largest difference between the two sides of that equation at `1e-8` board units or less, over a sweep of starting angles and thousands of random positions.

## Why the big triangle is right isosceles

Half of a right angle is 45°. The applet draws the two sides from `B` and `C` at 45° to the hypotenuse, so they meet at `A` with a right angle there and equal legs `AB = AC`: an [isosceles right triangle](wiki:Isosceles_triangle). The order along the bottom is always `B, M, N, C`. Tick *premise* to see the right-angle mark at `A`, the two 45° base angles and the matching tick marks: two on `MP` and `MB`, one on `NP` and `NC`, three on `AB` and `AC`.

## The hidden rotation and the 45° corner

Now turn the whole triangle a quarter turn around `A` — a [rotation](wiki:Rotation). The point `B` lands where `C` was, and `M` lands on a new point `M'` above `C`. The applet's hint draws those dashed lines. Because `CM' = BM` and `CC'` is perpendicular to `BC`, the little triangle `NCM'` is right-angled, so

> `(NM')² = CN² + CM'² = CN² + BM² = MN².`

Thus `NM' = NM`. The triangles `AMN` and `AM'N` have the same three side lengths, so they are [congruent](wiki:Congruence_(geometry)) by SSS. The angles `MAN` and `NAM'` are equal, and together with the right angle `MAM'` they make 90°. Each is 45°. Tick *statement* to see the target corner grow, and *hint* for the rotated triangle.

## Faithful details and honest edges

The applet starts P at a random angle between 30° and 60° and keeps it on the circle when dragged. Its four checkboxes start with *names* and *hint* on and *premise* and *statement* off; the hint box is wired to the same ShowNames setting, a small copy-and-paste quirk kept here. The original has no restart button, so *Fresh picture* was added; it keeps the boxes you chose. When P is dragged exactly onto `M` or `N`, the applet's angle calculation divides by zero. This port says so in the status line instead of drawing a broken triangle. No textual claim on the page was found to be wrong.

:::tip
Drag P right around the circle and watch the highlighted corner stay at 45°, then switch on premise and hint and compare the two tick-marked pairs of lengths.
:::
