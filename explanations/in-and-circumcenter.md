---
game: Move the corners of a triangle and watch a line across two marked points meet the line between its two centre points at a right angle.
howToPlay: Drag A, B or C, or focus a corner and move it with the arrow keys. Press Show to reveal clues, Make C = 30° for the equal-length case, and Check the claims to test your triangle.
---

Mark the point D on BC with BD = AB and the point E on AC with AE = AB. However you move the triangle, the segment DE crosses the line IO at a right angle. Only when the last corner is 30 degrees is DE also exactly as long as IO. The live cut-the-knot page now shows a GeoGebra model instead of the Java applet; an [archived 2014 copy of that same page](https://web.archive.org/web/20140131072353id_/http://www.cut-the-knot.org/Curriculum/Geometry/InAndCircumcenter.shtml) embeds `InAndCircumcenter` with the four Show checkboxes this port follows.

## The two centres and the two marks

The [incenter](wiki:Incenter) I is equally far from all three sides and sits at the meeting of the angle bisectors. The [circumcenter](wiki:Circumcircle) O is the centre of the circle through all three corners. The two tick marks on AB, AE and BD say those three lengths are the same: the side AB has been copied onto both sides through C. The logic test checks BD = AB and AE = AB, and that the incenter and circumcenter found by the applet's rotations match the usual side-length formulas on hundreds of triangles.

## Why the lengths match at 30 degrees

The page derives a formula that works for every triangle, then specialises it:

> `DE = 2 · IO · sin(C)`

When C is 30 degrees, sin(C) is 1/2, so DE = IO. The perpendicularity is a separate fact and does not need any angle at all. This test checks the formula on hundreds of random triangles and then turns B around C until C really is 30 degrees; DE and IO then agree to within a tiny rounding error. Because sin(150 degrees) is also 1/2, a triangle with C = 150 degrees gives equal lengths too — the page only claims that 30 degrees is enough, not that it is the only way.

## Why they cross at right angles

Press Show hint to see the construction from the page's first solution. A' and B' are the midpoints of BC and AC. D' and E' are the points of the incircle nearest to O along the lines IA' and IB'; X and Y are the feet of the perpendiculars from I to BC and AC. The rectangles make ID' half of CE and IE' half of CD, so triangle ID'E' is a scaled copy of CED. Since D' and E' are right angles, I, D', O and E' lie on a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) with diameter IO; the equal angles then force DE perpendicular to IO. Press Show statement to see the little square at their intersection S.

## Three parallels, and the siblings

The page adds that copying the other two sides gives two more lines, and all three are parallel. The test confirms this: for every triangle tried, the line from AC, the line from BC and DE have the same direction. The aside that IO cannot be perpendicular to them "because angles A, B, C are all 30 degrees" is confusingly worded — a triangle cannot have three 30-degree corners. What is true is that all three lines are perpendicular to IO for every triangle, while equality with IO needs C = 30 degrees (or C = 150 degrees). The sibling applets use the same premise but different proofs: B shows a point on the circumcircle and equilateral triangles, C draws excenters and their radical axis, and D uses a circle centred at I through O. This base applet alone draws the midpoint-and-foot construction described above.

:::tip
Try Make C = 30°, then press Check the claims; drag one corner a little and watch the equal lengths break while the right angle stays.
:::
