---
game: Points on a circle send slanted lines from a moving point P; the feet of those lines make a shape that keeps its size and form, and there is nothing to win.
howToPlay: Drag P or any green point round the circle, or focus one and use the arrow keys (Shift for bigger steps). Change the angle or the number of points, tick Show angles, and press Reset for fresh points.
---

This is a mathematical droodle from Bogomolny's applet: move a point P around a [circle](wiki:Circle) and the polygon made by the projected feet keeps its shape. The live cut-the-knot page still embeds ProjectedPoly (checked November 2026); the rule below comes from its text and the applet's bytecode. The logic test checks all 19 sizes and every whole-number angle from 10 to 170 degrees.

## How a foot is built

The applet puts N points A<sub>i</sub> on a circle of centre O and radius R, and another point P on that circle. For each radius OA<sub>i</sub> it turns that radius by the chosen angle &alpha;, draws through P a line parallel to the turned radius, and calls the crossing with OA<sub>i</sub> the foot M<sub>i</sub>. Write &phi;<sub>i</sub> for the direction of OA<sub>i</sub> and p for the direction of OP. Working through the two line intersections gives

> `M<sub>i</sub> = O + (R / sin &alpha;) &middot; (cos &phi;<sub>i</sub>, sin &phi;<sub>i</sub>) &middot; sin(&phi;<sub>i</sub> + &alpha; &minus; p)`

Every term depends on p, so the feet themselves move. What does not depend on p is how far apart they are: for any two of them, `|M<sub>i</sub>M<sub>j</sub>| = R &middot; |sin(&phi;<sub>i</sub> &minus; &phi;<sub>j</sub>)| / sin &alpha;`.

## What stays the same, and what the page overstates

Because every pair of feet keeps its distance, the polygon is [congruent](wiki:Congruence_(geometry)) to the one you started with: same sides, same angles, just turned and shifted. The page says the polygon "does not depend on the position of P"; taken literally that is wrong, and the test found feet moving more than a whole radius/tenth as P travelled. The true statement is that its shape and size do not depend on P. For N = 3 the sides fix the triangle by SSS; for N > 3 both the sides and the angles are fixed. The shape comes from the A<sub>i</sub> directions, while the size scales by `1 / sin &alpha;`.

## Two points and the circle through four of them

With N = 2 the four points P, M<sub>1</sub>, O and M<sub>2</sub> always lie on one circle, a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), whose radius is `R / (2 sin &alpha;)`. At the applet's opening angle of 90&deg; that is R/2 and OP is a diameter. The page also says the angles PM<sub>1</sub>O and PM<sub>2</sub>O always add to 180&deg;; the test found that false. Each is either &alpha; or 180&deg; &minus; &alpha;, so their sum is 2&alpha;, 180&deg; or 360&deg; &minus; 2&alpha; depending on where P sits. Likewise M<sub>1</sub>PM<sub>2</sub> and M<sub>1</sub>OM<sub>2</sub> are equal or supplementary, not always supplementary. The circle radius, the chord length and the congruence are the parts that survive.

## The applet's little habits

Reset spreads the A<sub>i</sub> almost evenly around the circle, jittering each by at most a fifth of a step, then places P at 0.8&pi; with the canvas's mirrored y direction. Changing N calls the same Reset. The angle slider runs from 10 to 170 degrees and N from 2 to 20, exactly as in the panel. The Show angles checkbox only adds marks; it never changes the construction. The port uses a Reset button to repeat that random placement, which the Java panel did not have.

:::tip
Try N = 2 with the angle near 10&deg; and walk P round the circle: the two feet sweep a long way while their distance stays fixed. Then switch Show angles on to see where the inclination is measured.
:::
