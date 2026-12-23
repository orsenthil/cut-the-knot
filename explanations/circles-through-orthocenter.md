---
game: "This is a picture to explore: circles drawn on the sides of a triangle meet the sides in six points, and those six points always lie on one circle. There is nothing to win or lose."
howToPlay: Drag the blue corners A, B and C, or focus one and use the arrow keys. Tick the boxes to show names and the hint that explains the circle.
---

This picture came from Problem 1 of the 2008 International Mathematics Olympiad. At first the six points look as if they have no reason to line up on one circle — until you notice where the circle's centre must be.

## Three circles through H

Drop the three [altitudes](wiki:Altitude_(triangle)) of triangle ABC; they meet at the [orthocenter](wiki:Orthocenter) H. Let M<sub>a</sub>, M<sub>b</sub>, M<sub>c</sub> be the [midpoints](wiki:Midpoint) of BC, CA, AB. The circle centred at M<sub>a</sub> through H cuts the line BC at A<sub>1</sub> and A<sub>2</sub>; its radius is `r<sub>a</sub> = M<sub>a</sub>H`, so the two crossings sit that far either side of M<sub>a</sub>. The other two circles give B<sub>1</sub>, B<sub>2</sub> and C<sub>1</sub>, C<sub>2</sub> in the same way.

## The circle is centred at O

Let O be the [circumcenter](wiki:Circumcenter) of ABC and `s<sub>a</sub> = OM<sub>a</sub>`. Because O lies on the perpendicular bisector of BC, OM<sub>a</sub> is perpendicular to BC, so Pythagoras gives `OA<sub>1</sub><sup>2</sup> = s<sub>a</sub><sup>2</sup> + r<sub>a</sub><sup>2</sup>` — the same for A<sub>2</sub>. The page compares powers of the vertices to show `(a/2)<sup>2</sup> − r<sub>a</sub><sup>2</sup> = (b/2)<sup>2</sup> − r<sub>b</sub><sup>2</sup>` and, since `(a/2)<sup>2</sup> + s<sub>a</sub><sup>2</sup> = R<sup>2</sup>`, that `r<sub>a</sub><sup>2</sup> + s<sub>a</sub><sup>2</sup> = r<sub>b</sub><sup>2</sup> + s<sub>b</sub><sup>2</sup> = r<sub>c</sub><sup>2</sup> + s<sub>c</sub><sup>2</sup>`. All six points are therefore [concyclic](wiki:Concyclic_points) about O. The logic test checked both equations and the six equal distances on more than four thousand triangles, to within 0.00001 board units.

## Red herrings and a small quirk

The page notes that "acute-angled" is a [red herring](wiki:Red_herring_(rhetoric)): the six points are concyclic for any non-degenerate triangle, and even the altitudes can be replaced by other concurrent lines. H is the [radical center](wiki:Radical_center) of the three circles and each altitude is a radical axis. In a right triangle H is a corner, the three chosen crossings can coincide, and the applet's own three-point circle has no centre; this port draws the proved circle centred at O instead, so the picture still tells the truth.

:::tip
Tick Hint and drag one corner far to a side: the dashed circumcircle, the segments joining the midpoints and the highlighted dots show the radical axes lining up with the altitudes.
:::
