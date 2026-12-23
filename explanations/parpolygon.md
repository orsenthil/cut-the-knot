---
game: "Drag the corners of the left six-sided shape: its opposite sides stay parallel, and the two yellow triangles on the right always match in size. There is nothing to win or lose."
howToPlay: Drag a numbered corner with a mouse or finger, or focus it and use the arrow keys (Shift for bigger steps). Press Hint to see how each yellow triangle is cut up, or New picture to start again.
---

A [hexagon](wiki:Hexagon) whose opposite sides are parallel hides a surprise: join corners 1, 3, 5 and then 2, 4, 6, and the two triangles have exactly the same [area](wiki:Area). The applet shows why in pictures. The live cut-the-knot page still embeds the original Java applet (checked with `WIDTH=500 HEIGHT=400`), so this port follows its bytecode rather than an archived copy.

## What the applet draws

Dragging a corner runs the applet's `AdjustSides`: it slides two other corners along their own sides until each side is parallel to the one three steps across. The left picture therefore stays a six-sided parpolygon. Every redraw copies it twice into the right half, once shifted up and once shifted down, and fills the triangles on alternating corners of each copy. The copies are translations, so they have the same shape and area as the original.

The *Hint* checkbox adds dashed lines. For each corner `Q(i)`, the applet draws the longest side of a small triangle made from `Q(i)` and two intersection points; together those lines cut each yellow triangle into three [parallelograms](wiki:Parallelogram) and one little triangle. That is the applet's proof without words, and it is why the dashed lines jump to a different endpoint when you drag a corner.

## Why the two areas match

Write the six side vectors as `e0, e1, ... e5`. In a convex parpolygon, opposite vectors point opposite ways, so the three sums

> `u = e0 + e3, v = e1 + e4, w = e2 + e5`

are the differences of the lengths of opposite sides, and because the hexagon closes, `u + v + w = 0`. They are therefore the sides of a small triangle. Its three side lengths are just the absolute differences of the opposite side lengths, so the two little triangles are [congruent](wiki:Congruence_(geometry)) by side-side-side.

Each yellow triangle consists of three parallelograms plus one copy of that small triangle, and the parallelograms together account for the original hexagon minus the small triangle. Hence each yellow triangle has area

> `(area of hexagon + area of small triangle) / 2`

which is the page's claim. The logic test verifies the equality and the average formula on every parpolygon in a 3-by-3 lattice (all `9^6` hexagons are visited), on 4,000 continuous parpolygons and after thousands of drags; the largest relative error was below `1e-9`. It also confirms that arbitrary hexagons, and parpolygons folded by a violent drag, can break the formula: convexity and parallelism really are needed.

## Two faithful quirks

The applet builds a parallel by stepping 100 side-lengths along it, and its intersection routine declares a point missing when the determinant is smaller than one pixel. This port keeps both choices, including hiding an intersection dot that the applet could not compute. The applet seeds six independent random angles in successive 60-degree slices, which need not make a parpolygon; here the opening picture and each *New picture* apply the applet's own `AdjustSides` to all six corners first, so the theorem is visible from the start. The New picture button is new: the applet only has the Hint checkbox.

:::tip
Try turning Hint on and dragging one corner slowly: watch which end of each dashed line is chosen, and check that the two reported triangle areas stay equal.
:::
