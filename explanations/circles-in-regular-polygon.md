---
game: "There is nothing to win here: lines from the top corner cut a regular polygon into triangles, and dots and circles appear in them."
howToPlay: Drag the top corner to turn the polygon, use + and &minus; to change how many sides it has, and tick the boxes to show the dots and circles.
---

Jeremy Dunn looked at a [regular polygon](wiki:Regular_polygon), joined one corner A to all the others, and noticed that dots and circles line up in a surprising way. Two of his five guesses hold for every size, and two of them stop working once the polygon has more than six sides. The logic test checked all of them for every size from 5 to 30.

## The circle through the centroids

The [centroid](wiki:Centroid) of a triangle is two thirds of the way from A to the middle of the opposite side. The middles of the polygon's sides lie on one circle, so squashing that circle towards A by two thirds puts every centroid on another circle, `cCircle`. The same squash leaves it [tangent](wiki:Tangent_lines_to_circles) to the two sides that meet at A. This is claim 2 (and the extra observation 4), and it is true for every polygon the applet offers.

## Incenters and the tangent circle

The dot at the [incenter](wiki:Incircle) of each triangle is the centre of its incircle. For five or six sides the incenters all lie on one circle, `iCircle` &mdash; but from seven sides on they do not: the circle the applet draws through three of them misses the others. The large red circle `tCircle` is different: it encloses every incircle, touches each one on the inside, and also touches the polygon's [circumcircle](wiki:Circumcircle) exactly at A. That is claim 3, and it holds for every size.

## The feet of the angle bisectors

Draw the [angle bisector](wiki:Angle_bisector) from A in each triangle and mark where it lands on the far side. For a hexagon the four feet form an isosceles trapezoid, which is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), so `aCircle` passes through all four. The page says this is "definitely true for N = 6"; the test agrees, and finds that it fails for seven or more sides just as claim 1 does.

## How long are the diagonals?

With the circumcircle of radius 1 and A at one end, the page measures chords from the point opposite A and gets `a<sub>k</sub> = 2|cos(&pi;k/N)|`. That formula is correct for those chords. The diagonals actually drawn from A have length `2|sin(&pi;k/N)|`, and the logic test confirms both. Each angle at A is one `(N&minus;1)st` part of the polygon's angle, `2&pi;(N&minus;2)/N`.

:::tip
Set the slider to 6 and tick every box to see all four circles at once. Then add one side and watch which circles stop passing through their dots.
:::
