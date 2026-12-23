---
game: "This is a picture, not a game: four straight lines make four circles that always meet at one point, and a snail-shaped curve always touches all four."
howToPlay: Drag the eight dots to move the lines. Tick “Circles” to show or hide the circles.
---

Four straight lines, each drawn through two dots. Take any three of them and you get a triangle; draw the circle around it. Do that for all four triangles and something surprising happens: the four circles always pass through one point. The snail-shaped curve is a limaçon, and it always touches all four circles.

## Four lines, four triangles, one point

Three lines make a triangle, and every triangle has a [circumcircle](wiki:Circumcircle). Four lines make four triangles, one for each line you leave out. All four of their circles meet at one point, the [Miquel point](wiki:Miquel_point) M: this is [Miquel's theorem](wiki:Miquel%27s_theorem). The configuration of four lines is a [complete quadrilateral](wiki:Complete_quadrilateral).

## The centres ride another circle

Each of the four circles has a centre. Johnson's theorem says the four centres lie on one circle, and that this circle passes through M as well. In the applet it is magenta; here it is the dashed circle. So five points - the four centres and M - sit on a single circle, of radius `r`.

## A snail that hugs four circles

A [limaçon](wiki:Lima%C3%A7on) can be written `z(t) = a + b&middot;t + c&middot;t&sup2;` with t running round the unit circle: a circle squared, then shifted and stretched. When `|b| = |c|` it has a sharp cusp and is called a [cardioid](wiki:Cardioid), the heart shape. Here `|b| = |c|` is exactly the radius of Johnson's circle, `a` is its centre, and the cusp is exactly M. Every position gives the same result: the cardioid is tangent to all four circles.

## How the applet computes it

Each line is boiled down to two complex numbers. `R` is the reflection of the corner of the canvas in the line, so it moves with the line. `w = conj(R)/R` is R pushed onto the unit circle, so it remembers only the line's direction. The applet then forms the three sums `K<sub>k</sub> = &Sigma; R<sub>i</sub>&middot;w<sub>i</sub><sup>4-k</sup> / P&prime;(w<sub>i</sub>)`, where `P(w) = &prod;(w - w<sub>i</sub>)`: the standard interpolation formula that writes down a polynomial through given values. The curve is `z(t) = K<sub>0</sub> - 2K<sub>1</sub>&middot;t + K<sub>2</sub>&middot;t&sup2;`. The checks confirm that this output is a cardioid with cusp M touching all four circles, and that a second, literal copy of the applet's arithmetic draws the same 101 points.

## The page, the dots, and what changed

No cut-the-knot page for this applet could be found: the porting manifest has no address for it and the site's list of applet addresses has no entry under the name, so there are no page claims to check and the applet's own code is the reference. Two of the eight dots used to open below the canvas - the applet scaled their y by the canvas width - so the port uses the height and every dot can be grabbed. The colours, the round dots and the Circles box are modernised; the four lines, the four circles, Johnson's circle and the curve are the applet's own construction.

:::tip
Drag one dot slowly and watch the four circles: they change shape and size, but they always meet at M and the curve always touches them.
:::
