---
game: Move a circle through two corners of a triangle and watch the new line across the other two sides always point the same way; there is nothing to win or lose.
howToPlay: Drag a blue point, or focus it and press the arrow keys (Shift for bigger steps). Press Hide names to change the labels, Clear trails to remove old lines, or New picture to start again.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelChords2.shtml) still embeds this Java applet. It shows a surprising fact: you can move the fourth point anywhere and the line it cuts from the two sides of the triangle keeps exactly the same direction. Here you can leave the old lines on screen and see them line up.

## The page's claim, checked

Let `B` and `C` be two vertices of `ABC`. A family of [coaxal circles](wiki:Coaxial_circle) passes through both. Circle `(D,B,C)` meets the lines `AB` and `AC` again at `P` and `Q`. The page says every `PQ` is parallel to every other one. The logic test swept `D` over a lattice for four triangles (over 800 non-degenerate positions) and also checked thousands of random ones: the largest sine of the angle between two chords stayed below `1e-9`. It also confirmed the page's "same side from A" warning: if `P` and `Q` are put on opposite sides of `A`, the four points stop being cyclic and the line is no longer parallel.

## Why the direction is fixed

Because `B`, `C`, `Q` and `P` lie on one circle, we have a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). Equal [inscribed angles](wiki:Inscribed_angle) standing on the same arc give `angle(QP, AB) = angle(QC, CB) = angle(AC, CB)`, which depends only on the triangle, not on `D`. In lengths along the two sides this is the [power of A](wiki:Power_of_a_point):

> `AB · AP = AC · AQ` &nbsp;(directed lengths)

The test checked this identity on thousands of circles; the relative error stayed below `1e-12`.

## The tangential side and the converse

The tangent to the circumcircle of `ABC` at `A` makes the same angle with `AB` that `PQ` does: both equal the angle at `C`. So each chord is parallel to the side through `A` of the [tangential triangle](wiki:Tangential_triangle); the measured sine of that angle stayed below `1e-9`. The page's converse also holds: if `M` and `N` on `AB` and `AC` satisfy `MN ∥ PQ`, then `AB · AM = AC · AN`, so `BCNM` is cyclic. The test checked both directions on more than a thousand positions each.

## What this applet really draws

The sibling applet *Parallel Chords* is a different puzzle: it starts with two parallel chords of one circle and asks about the line joining two crossings (a case of [Pascal's theorem](wiki:Pascal%27s_theorem)). Here there is one triangle and a moving circle through `B` and `C`. Faithful quirks of this applet: its circle radius is the average of the three distances from the centre instead of one exact radius; a `PQ` shorter than one board pixel keeps the previous line; and old chords are cleared only when `A`, `B` or `C` moves, not when `D` moves. The applet randomises its triangle on every load and has no reset button, so this port uses the mean of its random positions and adds New picture for a repeatable fresh start. It also hides the chord instead of drawing the NaNs the applet produces when `B`, `C` and `D` line up.

:::tip
Drag D slowly past the line BC and watch the old chords fan out, then move A and see all but the newest chord vanish at once.
:::
