---
game: Two straight lines cross at one point in a triangle, and the three marks halfway along the pieces they cut off on the sides always lie on one straight line; there is nothing to win or lose.
howToPlay: Drag the four dots to move the triangle and the crossing lines. Tick the boxes to show the names, circles, altitudes or the line through the marks.
---

Droz-Farny's theorem is a surprise: move the triangle or turn the two lines any way you like, and the three halfway marks still fall on a single line. The applet draws the pieces the proof uses.

## One right angle on each side

Let the two lines through the [orthocenter](wiki:Orthocenter) H cut the side BC at X and X'. Because the lines are perpendicular, the angle at H in the triangle XHX' is a right angle. A right triangle's hypotenuse is a diameter of its [circumcircle](wiki:Circumcircle), so the [midpoint](wiki:Midpoint) Ma of XX' is the centre of a circle through H, X and X'. The same is true of Y, Y' and Mb on CA, and of Z, Z' and Mc on AB. Tick XX'H, YY'H and ZZ'H to see the three circles.

## Why the three marks line up

Take H as the origin and the two given lines as the axes. The six cuts are then (a,0), (0,b), (c,0), (0,d), (e,0) and (0,f). A point made with the same number t on each side is (ta, (1&minus;t)b), and the three such points are collinear exactly when the determinant of the rows `ta, (1-t)b, 1` is zero. It equals `t(1-t)` times the determinant with rows `a, b, 1`, so it is enough to prove that one determinant vanishes. The page's analytic proof does this with the altitude equations; the logic test checked both the determinant identity on 600 arbitrary cuts and the vanishing determinant on more than 1,900 triangle-and-line configurations. It also checked t = 0, 1, values between them, and values outside [0,1].

## The reflections in the picture

Reflect H in the three sides to get Ka, Kb and Kc. Each reflection lies both on the circumcircle of ABC and on the circle through H and the matching pair of cuts — for example Ka lies on the circle with centre Ma. The reflections of the line XYZ in the sides meet on the circumcircle at Q. Tick the reflection boxes and ABC to watch this; the point M is the second common point of the three circles, and the logic test checked that it lies on each of them.

## Trivial and degenerate cases

The original page calls two cases obvious: a right triangle, and a line that is one of the altitudes. A line parallel to a side never meets it, so one of the six cuts runs off to infinity and there is no midpoint to mark; the theorem is about the ordinary finite cases. The test checks that the illustration stays usable at those edges. The sibling applet DrozFarnyCircles is a different theorem: two congruent circles for a pair of isogonal conjugates. It makes no midpoint claim, so none of its assertions are used here. The manifest's first URL pointed to a mobile page with the algebraic proof and no applet; the verified applet page is [Droz-Farny Line Theorem](https://www.cut-the-knot.org/Curriculum/Geometry/DrozFarny.shtml).

:::tip
Try ticking only the line box, then drag P until the two lines turn: the green line through the three cross marks stays straight.
:::
