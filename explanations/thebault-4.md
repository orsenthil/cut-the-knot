---
game: Drag the three corners of a triangle and watch three special lines keep meeting at one dot. There is nothing to win or lose.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show more lines, circles and names, then press Reset to start again.
---

Drop a [altitude](wiki:Altitude_(triangle)) from each corner of a triangle. The three feet make a smaller [orthic triangle](wiki:Orthic_triangle), and the three corner pieces left over are scaled copies of the big one. Something surprising happens to their Euler lines.

## Three copies of the same triangle

Write the feet of the altitudes from `A`, `B`, `C` as `A'`, `B'`, `C'`. The corner triangles `AB'C'`, `A'BC'` and `A'B'C` are directly similar to `ABC`. A [spiral similarity](wiki:Spiral_similarity) centered at each foot carries one copy to the next. The applet takes the feet, the three corner triangles' [circumcenters](wiki:Circumcenter) `Oa, Ob, Oc` and their [orthocenters](wiki:Orthocenter) `Ha, Hb, Hc` straight from those triangles. Tick the matching boxes to see them.

## The three Euler lines

Join each `H` to its `O`: that is the [Euler line](wiki:Euler_line) of one small triangle. The three dashed grey lines meet at one point `P`. The applet crosses each pair of lines and averages the three answers to guard against rounding; the logic test crosses two lines directly and checks that the third goes through the same point. It did so for thousands of triangles, including ones with an obtuse angle, and the two answers agree.

## The circle through the feet

The feet `A'`, `B'`, `C'` lie on the [nine-point circle](wiki:Nine-point_circle), whose center is halfway between the big triangle's circumcenter and orthocenter and whose radius is half its circumradius. Tick *9-point circle*: the green dashed circle passes through all three feet and through `P`. Tested over the whole lattice of triangles, the distance from `P` to that center equals the radius every time, apart from rounding.

## A distance that adds up

Of the three lengths `PA'`, `PB'`, `PC'`, the longest is exactly the sum of the other two. Which foot gives the longest length changes with the triangle, so the original page says only "one of the distances" — the logic test checked that all three feet take a turn. In the starting triangle `PA' = 152`, `PB' = 40` and `PC' = 112`. For a right triangle two feet land on the same corner and one small triangle collapses, so there is no Euler line to draw; the page assumes a general triangle. Its proof stops at "to be continued", so this page verifies the claim by computation rather than pretending to supply the missing proof.

:::tip
Tick all five boxes, then drag a corner until the triangle is very long and thin: watch the three Euler lines swing around `P` and see which of the three distances becomes the longest.
:::
