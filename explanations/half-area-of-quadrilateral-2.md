---
game: "This is a picture, not a game: one straight line from C can split a four-sided shape into two equal parts."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick Hint to see the midpoint line that picks the cut.
---

Move the corners of a four-sided shape and a line from C still cuts it exactly in half. The trick is to draw a parallel first, then take a midpoint. This is Professor McWorter's answer to the problem that the earlier applet solved from the midpoint of a diagonal.

## A parallel line, then a midpoint

Draw the diagonal `AC`. Through either B or D draw a line [parallel](wiki:Parallel_(geometry)) to `AC`; it meets the opposite side at E. If it was drawn through D, E lies on line AB and M is the midpoint of BE. If it was drawn through B, E lies on line AD and M is the midpoint of DE. The applet picks the first case when M lies on AB, and the second otherwise. The segment `CM` is the cut.

## Why the little triangle is halved

M is the [midpoint](wiki:Midpoint) of the side of triangle CBE (or CDE) that lies on AB (or AD). A segment from a vertex to the midpoint of the opposite side is a [median](wiki:Median_(geometry)): it divides that triangle into two equal areas. That part is true whatever the shape does.

## Why the triangle is the whole shape

The parallel through D (or B) makes E and D (or E and B) sit on a line parallel to AC. Triangles with the same base AC and vertices on that line have equal [area](wiki:Area). Swapping one triangle for the other shows that triangle CBE, or CDE, has exactly the area of the whole [quadrilateral](wiki:Quadrilateral). Halving the triangle therefore halves the quadrilateral, provided M really lies on a side of it.

## Does one case always work?

The page says one of the two cases always takes place. Here is its reason: K, the midpoint of BD, lies inside that diagonal, so the parallel to AC through K crosses either AB or AD. In triangle BDE (or DBE) the segment from the midpoint K of BD parallel to DE ends at the midpoint of BE (or DE), which is exactly M. Tick Hint to see that line. The logic test confirms the claim on more than thirty thousand generated convex quadrilaterals with no failure: CM halves the shape every time. One quirk is kept from the applet: its `AreParallel` test uses the tolerance `0.005`, so when DA and DB are almost the same direction it sets E = B or E = D without intersecting. For those nearly flat corners the drawn cut is slightly off, and the status says so.

:::tip
Tick Hint and drag a corner until the two coloured parts look equal; then try to make the warning about uneven parts appear.
:::
