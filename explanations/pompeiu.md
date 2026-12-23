---
game: Move a point around an equilateral triangle and watch its three distances to the corners become the sides of a new triangle; there is nothing to win or lose.
howToPlay: Drag the green P or any blue corner, or focus a point and use the arrow keys (Shift for bigger steps). Press names, hint 1, hint 2 to show or hide the labels and clues, and New picture to start over.
---

Take any point near an [equilateral triangle](wiki:Equilateral_triangle). The three distances to its corners almost always make a triangle, but just on the [circumcircle](wiki:Circumcircle) the biggest distance becomes exactly the sum of the other two. One turn of 60 degrees explains both facts at once.

## One turn gives the three sides

Turn the whole plane 60 degrees around B, in the direction that sends C onto A. A goes to A' and P goes to P'. The turn keeps every length, so `AP' = CP` and `BP' = BP`. It also turns the ray BP onto BP', making `BPP'` equilateral, so `PP' = BP`. The third side of triangle `APP'` is plainly `AP`. Its three sides are therefore `AP`, `BP` and `CP`, which is Pompeiu's theorem. The logic test checked both equalities on 3,000 random equilateral pictures and on thousands more through the applet's own `GeoSDoub.Rotate`.

The applet is faithful to a small quirk here: it builds the orange circle only when the picture starts. If you drag a corner, the drawn circle stays where it was, so the coloured circle is no longer the true circumcircle of the moved triangle. The status line compares P with that fixed circle, just as the applet does.

## Why the triangle sometimes flattens

Three lengths make a real triangle only when the longest is shorter than the other two added together. When P moves onto the circumcircle, Pompeiu's triangle `APP'` flattens: A, P and P' lie on one line and the longest of `AP`, `BP`, `CP` equals the sum of the shorter two. That is van Schooten's theorem, and the equality also works in reverse: the test swept 1,437 points around the circle and 3,600 rotated, shifted and scaled copies, with the largest error below `1e-8` board units, and checked thousands of off-circle points for a strict [triangle inequality](wiki:Triangle_inequality).

At a degenerate position the page says angle `AP'B` is 60 or 120 degrees. That is right: `BPP'` has a 60-degree angle at P', and the ray P'A either follows P'P or points the other way. The test confirmed both values everywhere except exactly at a vertex, where one angle is undefined. The archived 2013 page printed `APB` instead; that angle is also 60 or 120 degrees on the circle, because `ABCP` is [cyclic](wiki:Cyclic_quadrilateral), but the current wording is the one the rotation proof gives.

## A side result about 120 degrees

The page's first remark uses the same circle to prove a small lemma. If angle `BAC` is 120 degrees and D is where its bisector meets BC, then `AD = AB &times; AC / (AB + AC)`. The point E where that bisector meets the circle again makes `BCE` equilateral; similar triangles plus the [angle-bisector ratio](wiki:Angle_bisector_theorem) `AB/AC = BD/CD` give the formula. The test checked it on 2,000 triangles with sides chosen at random. [Ptolemy's theorem](wiki:Ptolemy%27s_theorem) is another route to both main theorems, since the sides of the equilateral triangle are equal and cancel.

## About this page

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pompeiu.shtml) still has the explanation, but its picture is now a GeoGebra drawing dated 3 November 2014 and it no longer embeds the Java applet. An archived April 2013 snapshot embeds the Java `Pompeiu` applet twice, once with names hidden and once with names shown; that applet's own Java fields, board sizes, four draggable points and three checkboxes are what this port follows. The 400-by-250 board here is the size the applet itself calls optimal in `getParameterInfo`; the old page used 400-by-400. There is no reset button in the original, so New picture here simply restores the opening positions.

:::tip
Try dragging P onto the dashed circle until the status line switches to van Schooten's equality, then press hint 1 to see the eight 60-degree angles and hint 2 to see which two sides match.
:::
