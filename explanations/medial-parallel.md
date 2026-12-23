---
game: Pull a triangle about and watch a red path of six lines always find its way back to where it started.
howToPlay: Drag a corner, or drag the round dot P along the bottom side. You can also focus a dot and use the arrow keys.
---

Start at P on side AB. Draw the parallel to BC until it meets CA, then the parallel to AB from there until it meets BC, then the parallel to CA until it meets AB, and go round again in the same order: BC, AB, CA, BC, AB, CA. Six lines later you are back at P, however you pull the triangle and wherever P sits. The applet draws exactly this, plus the [medial triangle](wiki:Medial_triangle) and the [medians](wiki:Median_(geometry)) as options. I could not find the applet's own cut-the-knot page, so what follows is what the construction itself says; the logic test checks each statement on thousands of triangles.

## Why it closes

Give P the fraction `t` of the way along AB from B. A line parallel to BC cuts the other two sides in the same ratio ([the intercept theorem](wiki:Intercept_theorem)), so each parallel carries the fraction along to the next side, but measured from the other end. After three lines you land on AB again at the fraction `1 &minus; t`, at the mirror image of P in the midpoint of AB. Three more lines mirror it back to `t`: that is P. The test confirms that the sixth point is P to rounding error, including when P is at a corner of the triangle.

## The hexagon

The six lines form a hexagon whose opposite sides are parallel: the first and fourth are both parallel to BC, the second and fifth to AB, the third and sixth to CA. Its vertices sit in pairs, one pair on each side of the triangle, each pair symmetric about that side's midpoint. So their average is the same as the average of the three midpoints, which is the [centroid](wiki:Centroid) of ABC: the point where the three medians meet. Show the medians to see the green dot, which does not move however you move P.

## When P is the midpoint

At the midpoint of AB the mirror image of P is P itself, so the six lines collapse. The first parallel to BC through the midpoint of AB reaches the midpoint of CA, the next reaches the midpoint of BC, and the path runs round the medial triangle twice. That is why the applet offers the medial triangle: it is the one case where the hexagon becomes a triangle, and each of its sides is parallel to a side of ABC and half as long.

When two sides of the triangle are nearly parallel, as in a flattened triangle, the applet's own intersection formula gives up (it answers NaN when its determinant is below 1), so this page says so and hides the path rather than draw nonsense.

:::tip
Show the medial triangle and slide P slowly towards the middle of AB. Watch the hexagon shrink onto the blue triangle.
:::
