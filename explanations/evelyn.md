---
game: Six circles fit round a triangle, each one touching the sides and the circle before it.
howToPlay: Drag the corner dots or the dot on the dotted line, or focus a dot and use the arrow keys. Choose a pair of circles to colour, then press Check the claim.
---

The old page states the [six circles theorem](wiki:Six_circles_theorem): “In a triangle, any chain of circles that touch their neighbors and successive pairs of sides of the triangle counts at most six circles.” Drag P and watch what the seventh circle would do.

## A circle in every corner

A circle [tangent](wiki:Tangent) to two sides of a corner has its centre on the [angle bisector](wiki:Angle_bisector) — the dotted line at A. P is that centre for the first circle, and its radius is its distance to either side through A. The next three centres lie on the bisectors at B, C and A again, so the chain visits the corners in the order A, B, C, A, B, C.

## Finding the next circle

Write the bisector foot at corner B as C, the previous circle's centre as O and its radius as `r`. A new centre at `B + t·(C − B)` has radius `d·t`, where `d` is the distance from C to the side through A. Being tangent to the previous circle gives a [quadratic equation](wiki:Quadratic_equation) `a·t² + 2b·t + c = 0`, with `a = |C−B|² − d²`, `b = (C−B)·(B−O) − r·d` and `c = |B−O|² − r²`. The applet keeps the root between 0 and 1 and draws up to five more circles.

## Why six is enough

Starting with P at fraction `1 − Ta` along A's bisector, the chain comes back to exactly that circle after six steps. The logic test checks this for 156 triangle-and-start combinations and 600 extra random triangles: every circle that touches the two sides *as segments* also touches its neighbours, and the seventh circle is either the first again or does not fit. So the page's “at most six” claim holds where the theorem's circles lie inside the triangle.

## A quirk of the old drawing

The applet's quadratic solver keeps its first root. With a very large first circle that root may put a circle tangent to a *line beyond* a side rather than to the side itself; then the seventh circle is not the first. The picture still stops at six circles, because the applet's loop draws only six. The logic test pins one such case (a narrow triangle with P near the bisector foot) and the difference from the sibling applet EvelynN: that one lets you grow an n-sided polygon and reports chains of up to `2n` circles, whereas this triangle-only applet reports six.

:::tip
Try P close to A, then close to the dotted foot: how does the size of the first circle change the six that follow?
:::
