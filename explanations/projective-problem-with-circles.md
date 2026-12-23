---
game: Move a point around a circle and watch a matching triangle and two circles follow it; there is nothing to win or lose.
howToPlay: Drag P, or focus it and press the arrow keys (Shift for bigger steps). Slide the offset bar, press the four labels, or press Reset picture.
---

This is a picture to explore rather than a game to win. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ProjectiveProblemWithCircles.shtml) still embeds the Java applet this port follows, and the claims below are checked in the logic test over every slider position and many positions of P.

## What the construction draws

Start with the chord `MN` and a point `P` on the same circle. Lay off `BM = MP` to the left of `M` and `CN = NP` to the right of `N`. Through `B` and `C` draw lines that make half the angle `MPN` with the base; their meeting point is `A`. So `ABC` is an [isosceles triangle](wiki:Isosceles_triangle): `AB = AC`, both base angles are `&frac12; &angle;MPN`, and the two coloured arcs lie on its [circumcircle](wiki:Circumcircle).

The page's reshuffle paragraph says `AM = MP` and `BN = NP`, but its main statement, the proof and the applet all use `BM` and `CN`. This port follows the main statement. The logic test confirmed the equal lengths and the two half angles at all 9,000-odd sampled positions.

## The half-turn angle relation

The page claims, and this construction confirms, that

> `2 &angle;MAN + &angle;MPN = 180&deg;`

When `MN` is a diameter (the offset slider at 0), [Thales' theorem](wiki:Thales%27_theorem) makes `&angle;MPN = 90&deg;` for every P, so `&angle;MAN = 45&deg;`. That is the Romanian Olympiad problem: `BM&sup2; + CN&sup2; = MN&sup2;` because it equals `MP&sup2; + NP&sup2;`. Sliding the offset moves `MN` off the diameter and changes `&angle;MPN`, but it stays fixed while P travels round one arc — an [inscribed angle](wiki:Inscribed_angle) over the same chord — and the relation keeps holding. The largest error in the sweep was below `1e-7` radians.

## Two circles and the point Q

Keep the chord fixed and move P. The apex A stays on another circle through M and N. Its centre `Q` is the midpoint of the arc `MN` on A's side of the first circle, so Q itself lies on P's circle. It also lies on the line `AP`, and `AP` is the [angle bisector](wiki:Angle_bisector) of `&angle;MPN`. The test checked all four statements, for both branches of the chord, and also checked that Q and the radius of A's circle do not change as P walks round an arc.

Two faithful quirks: the applet averages its three circumcircle radii instead of taking one, and its line intersection treats a determinant below 1 as parallel. Its labelled `Q` is drawn at the circle's rightmost point even when the true centre of A's circle is elsewhere; here the label marks the page's Q instead. Pressing Hint shows that true Q and the two proof circles. A pointer drag here snaps straight to the circle rather than keeping the applet's grab offset.

:::tip
Try pressing Premise, then drag P right down to M: the construction disappears when the two sides become too short, just as the applet's Compute stops updating.
:::
