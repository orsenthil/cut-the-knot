---
game: Move the six corners of a propeller picture and watch its copies fit together to cover the plane; there is nothing to win or lose.
howToPlay: Drag a round point, or focus it and press the arrow keys (Shift for bigger steps). Drag inside the hexagon to move all six points at once, and use the buttons to show names, hide the tiling, start again or try a new triangle.
---

Stuart Anderson's article on the [original cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PropellerTiling.shtml) proves the asymmetric-propeller theorem without complex numbers. The live page still embeds the Java applet this port follows, and its article text is intact, including the instruction to rotate by &pi;; the plain-text extract used during porting dropped that symbol, not the page. Here the same picture is drawn from plain numbers, so every claim can be measured.

## Building one unit cell

Start with a triangle `A0 A1 A2`. Put `P_i` at the reflection of the [centroid](wiki:Centroid) in `A_i`. For each side, apply the direct [similarity](wiki:Similarity_(geometry)) centred at `A_i` that sends the next corner to the one after it; the image of `P_i` is `L_i`. The yellow original and its three orange/green copies form the unit cell. A [half-turn](wiki:Point_reflection) about `M1`, the midpoint of `P2` and `L1`, supplies the inverted partner; eight copies are placed by [translations](wiki:Translation_(geometry)).

## Three periodicities, two of them independent

Write `M_i = (P_(i+1) + L_i) / 2`. The applet uses the two steps `v1 = 2(M1 - M0)` and `v2 = 2(M2 - M0)`; a third step `v3 = v2 - v1` is their difference, so only two are independent, just as the article says. Following four corresponding sides across the tiling moves a point by one of these steps. The logic test checks all 216 cell points, 108 guide segments and eight blue segments against a second transcription written with complex multiplication, in 375 positions: a lattice sweep and 320 random triangles with freely moved `P` points.

## The similar triangle and its midpoints

Take the `M0` points in the home cell, the cell shifted by `v2`, and the cell shifted by `-v1` &mdash; the three black dots. In every tested position their triangle is directly similar to `A0 A1 A2`, matching the page's claim that corresponding points in three mutually neighbouring cells form a similar triangle. The three red dots bisect its sides, so they form its medial triangle, also similar to the original. The page has a small typo, "they themselves for a triangle"; it means "form a triangle".

## Hexagons, and two faithful quirks

Because each [hexagon](wiki:Hexagon) is copied by a half-turn, its opposite sides are parallel and equal and its centre is the midpoint of each pair of opposite corners. The test confirms that around every red dot. The article's passing remark that each triangle touches three other triangles and three hexagons also holds exactly: the original meets just its three similar copies at its corners, and none of its three sides is shared with another coloured triangle, so each side faces a hexagonal gap.

The bytecode keeps an angle branch returning &pi; when the cosine exceeds 0.99, but its other condition needs a negative squared distance, so it can never run: collinear points get angle zero. The port keeps that dead branch. The applet's `ShowNames` and `UseColor` flags are set but never read by its drawing code; here they become real Show names and Tiling buttons. Reset, New triangle, keyboard movement and the two-pixel drag limit are presentation additions, not changes to the geometry.

:::tip
Try dragging `P1` far out until the green cells stretch, then switch the tiling off and back on to see that the red dots remain the midpoints of the black-dot triangle.
:::
