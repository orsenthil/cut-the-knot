---
game: Two coloured shapes make a red shape as you drag their corners and the centre point; there is nothing to win or lose.
howToPlay: Drag a corner, the centre O or the cursor, or focus one and use the arrow keys (Shift for bigger steps). Choose how many corners each shape has, switch Labels, Central symmetry or Supporting lines, and press New picture to start over.
---

The red outline is built one corner pair at a time: take a corner of the left shape, add a corner of the right shape, and plot the result. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PolyAddition.shtml) still embeds the Java applet this port follows, so its wording and options could be checked directly.

## Adding points, then whole shapes

Fix a point O and read each place as a [radius vector](wiki:Position_vector) from O. Adding two places is the parallelogram rule:

> `A + B = (A.x + B.x − O.x, A.y + B.y − O.y)`

The page defines the sum of two sets as every such pairing:

> `X + Y = { A + B : A is in X and B is in Y }`

This is [Minkowski addition](wiki:Minkowski_sum). The applet makes all `left × right` pairs — 12 at the opening 3 and 4 corners — and draws a dot at each one, then chooses the outer dots for the red outline.

## Why the centre O does not change the shape

The page says that moving O from O to O′ translates the whole sum the same distance in the opposite direction. If the shift is `d = O′ − O`, every plotted sum loses `d`:

> `(A + B − O′) = (A + B − O) − d`

Every corner moves together, so distances, edge directions and the shape itself stay the same. The logic test confirmed this on 400 random shifts with both polygons and O inside the board; the largest coordinate error was below `1e-8` board units. That is why the page can talk about adding shapes without naming an origin at all.

## Reading the corner names

The page says each red corner is always related to one corner of each addend, with the left index written first. The applet writes the name `ij` at the sum of left corner `i` and right corner `j`, so red corner `21` is left corner 2 plus right corner 1. The test checked every drawn name against that sum on all 49 side-count pairs, with and without Central symmetry: the relation held for every pair. It also checked the applet's 3-to-9 range: the scrollbars are constructed with a maximum of 10 and a visible span of 1, so their highest reachable value is 9, exactly as the page says. Changing either count rebuilds both shapes, as the applet does.

With Central symmetry on, the right addend becomes the mirror of the left one in O: each corner `p` becomes `2O − p`, and its slider is switched off. The test verified that all pairwise sums are then symmetric about O for 3 through 9 corners. The port labels only the drawn corners; the applet stores a name for every interior pair as well, which at 9 by 9 corners would overlap unreadably.

## A quirk in the red outline

The applet chooses outer dots with a gift-wrap whose angle is `90 × |dy| / (|dx| + |dy|)` instead of a true [angle](wiki:Angle). That shortcut puts upper-left and lower-left directions in the same range, so the red outline can skip boundary corners and even zigzag; with Central symmetry it can visit only part of the boundary. The test compares the core with a second, literal transcription of that method on all 49 side-count pairs and 3,000 random pictures, and also measures the true [convex hull](wiki:Convex_polygon) to show the difference. This port keeps the quirk deliberately: the plotted sums and their `ij` labels are faithful, and the page never claims the red outline lists every corner. One harmless typo in the applet's control hint, "Left inex on left, right index on right", is kept in the code rather than shown on the page.

:::tip
Turn Labels on, then drag O and watch the red shape move the opposite way; switch on Central symmetry and see which corner pairs make the two ends of each long edge.
:::
