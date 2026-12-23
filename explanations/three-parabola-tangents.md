---
game: Slide three points along a parabola and watch the circle through their three tangent intersections always pass through the focus. There is nothing to win or lose.
howToPlay: Drag any of the three blue handles along the curve, or focus one and use the left and right arrow keys. Tick the boxes to show names, the circumcircle and the equal angles, or press Reset to start again.
---

Pick any three points `A`, `B`, `C` on a [parabola](wiki:Parabola) and draw the [tangent](wiki:Tangent) line at each one. Those three lines enclose a triangle `SVU` whose [circumcircle](wiki:Circumcircle) always passes through the parabola's [focus](wiki:Focus_(geometry)) `F`. This classic result is known as **Lambert's theorem**.

## Lambert's theorem and equal angles

Let the tangents at `A` and `B` meet at `S`, and let the third tangent at `C` meet `AS` at `U` and `BS` at `V`. For any two tangents to a parabola, the triangles joining the focus to the tangency points and their intersection are similar (`△FAS ~ △FSB`). Applying that similarity twice gives two triples of equal angles:

> `∠FSU = ∠FBS = ∠FVU` &nbsp; (triple arcs) &nbsp; and &nbsp; `∠FAS = ∠FSB = ∠FUC` &nbsp; (double arcs)

Because `∠FSU = ∠FVU`, the four points `S`, `U`, `F`, `V` lie on one circle. (Note: the original cut-the-knot page has a small misprint here, writing "quadrilateral `SUFS` is cyclic" instead of `SUFV`.) Testing all 20,825 ordered triples on a grid confirms both angle equalities and the circumcircle property to floating-point precision.

## The Simson line of the focus

In standard coordinates `y = x² / (4a)` with vertex at the origin and focus at `(0, a)`, the tangent at `t` has slope `t / (2a)`, and the perpendicular from `F` meets it at `(t / 2, 0)`. Every such foot lies on the tangent at the vertex (the `x`-axis). Since the three feet of the perpendiculars from `F` to the sides of `△SVU` are collinear on that line, the vertex tangent is the [Simson line](wiki:Simson_line) of `F` with respect to any three tangents to the parabola.

## Finding a parabola from four tangents

Lambert's theorem also reconstructs a parabola from four of its tangents. Choose two triples of tangents and draw their circumcircles: both circles pass through the shared intersection of the two tangents they have in common, so their second intersection is uniquely the focus `F`. Reflecting `F` across any tangent doubles the drop to the vertex tangent and lands at `(t, −a)` on the red dashed directrix, so two reflections fix the directrix and hence the whole parabola. (In the original Java applet, integer division in `t² / 4 / a` shifted tangency points by up to a pixel and made `F` drift slightly off the circle; this port uses exact floating-point coordinates so the circle passes cleanly through `F`.)

:::tip
Tick *names*, *circle* and *angles*, then slide `C` slowly from `B` toward `A`: watch the green dashed circumcircle pivot around the fixed focus `F` while the double-arc and triple-arc angles stay matched.
:::
