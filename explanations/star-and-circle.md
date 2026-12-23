---
game: "This is a picture to explore: a circle is drawn round each point of a five-pointed star, and the places where neighbouring circles cross again hide a surprise."
howToPlay: Drag any tip of the star, or pick it with the Tab key and move it with the arrow keys.
---

Cut a five-pointed star into a pentagon in the middle and five triangles round it. Draw the [circle through the corners](wiki:Circumscribed_circle) of each triangle. Two neighbouring circles both pass through one corner of the pentagon (black dot), and they cross once more somewhere else (red dot). Those five red dots lie on a sixth circle, however you pull the tips. This is the [five circles theorem](wiki:Five_circles_theorem), usually credited to Miquel.

## Four lines, one point

The star is made of five straight lines. Any four lines in general position (no two parallel, no three through one point) form a [complete quadrilateral](wiki:Complete_quadrilateral) with four triangles in it, and the four circles round those triangles all pass through one point, its [Miquel point](wiki:Miquel%27s_theorem).

Two neighbouring tip triangles use only four of the five lines: two that they share and one more each. So both are among the four triangles of one four-line, and their circles meet at its Miquel point. That point is the red dot. It cannot be the black corner itself: if it were, one of the other two circles would have to pass through three points of one straight line. So in general position the two circles really do cross twice.

## Five lines, one circle

Leaving out each line in turn gives five four-lines, and their five Miquel points are exactly the five red dots. The five Miquel points of five lines lie on one circle, the first step in [Clifford's chain of theorems](wiki:Clifford%27s_circle_theorems): two lines give a point, three a circle, four a point, five a circle, and so on.

The original page says this argument "proves the statement". It does turn the statement into the five-line theorem, but that theorem is quoted as known, not proved there. The page also says there are simple direct proofs, "to be continued", and gives none.

## Where the words need care

The page says such a star can be built by extending the sides of any pentagon you start with. That is not so for every pentagon. The two sides next to a given side meet beyond it only if the outline turns through less than 180&deg; in total at that side's two ends. A square with one corner nicked off fails: some of the extensions it needs are parallel and never meet. It does work when every pair of neighbouring turns adds to less than 180&deg;, as in a regular pentagon.

You can also drag the tips until the shape is no ordinary star. The theorem is about the five whole lines, so the picture extends them (dashed) and the red dots still share a circle. The special cases are real exceptions. If two lines are parallel, a triangle is missing. If three tips fall in a row, a triangle shrinks to nothing. For some positions the sixth circle opens out into a straight line. And if all five lines touch one [parabola](wiki:Parabola), every Miquel point is its focus, so the five red dots become one.

## What was checked and changed

The logic test repeats the applet's own calculation and compares it with this page's on thousands of stars, then tests each statement above, using numbers rather than proof. The applet gives up on a very thin triangle (its test for parallel lines is a fixed size), and this page still draws it. The dashed extensions, the checkbox that hides the sixth circle, the keyboard control and the Reset button are new. The cut-the-knot page now shows a GeoGebra drawing; its [2006 copy](https://web.archive.org/web/20060928051750/http://www.cut-the-knot.org/Curriculum/Geometry/StarAndCircle.shtml) embeds the Java applet ported here.

:::tip
Hide the sixth circle, pull one tip far out, and guess where the circle will be before showing it again.
:::
