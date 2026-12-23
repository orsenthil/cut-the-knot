---
game: Move the corners of a four-sided shape and watch three crossings stay on one straight line; there is nothing to win or lose.
howToPlay: Drag A, B, C, D or K, L, M, N, or focus a point and use the arrow keys (Shift for bigger steps). Press Show names to change the labels and Reset to start again.
---

Drag one corner of a four-sided shape and four new crossings move with it, yet three of the points never leave one straight line. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ProjectiveQuadri.shtml) still embeds the Java applet this port follows, twice: once with names hidden and once with names shown.

## Building the picture

Pick K, L, M, N on sides `AB`, `BC`, `CD` and `DA`. Let `P = AC ∩ BD`. The line `PK` meets the opposite side `CD` at `K'`; likewise `L'` lies on `DA`, `M'` on `AB` and `N'` on `BC`. All four lines `KK'`, `LL'`, `MM'` and `NN'` pass through `P`. Now put `E = KM ∩ LN` and `E' = K'M' ∩ L'N'` (the applet calls these two points `I` and `O`). The page claims that `E`, `P` and `E'` are [collinear](wiki:Collinearity).

The logic test checked that claim with exact line intersections on 77,649 lattice pictures and 4,000 random ones. The scaled distance from `E` to the line `PE'` stayed below `1e-8`; if two lines run parallel, their crossing is treated as a point at infinity and the test skips that picture. It also checked that each prime point lies on the opposite side and that all four cevians pass through `P`.

## The parallelogram case

Let `X = AB ∩ CD` and `Y = BC ∩ AD`. If `AB || CD` and `BC || AD`, both points are at infinity and the shape is a [parallelogram](wiki:Parallelogram). Then `P` is the middle of both diagonals, so the whole picture has half-turn symmetry about `P`: `K'` mirrors `K`, `L'` mirrors `L`, and so on, hence `E'` mirrors `E`. Three points connected by a half-turn are plainly on one line. On 1,854 random parallelograms the test found `P` at the diagonal midpoint and every mirrored point matching to `1e-8` of the board's scale.

## Why every other quadrilateral works

If `X` or `Y` is finite, a [projective transformation](wiki:Projective_transformation) can send the line `XY` to infinity. Straight lines stay straight and crossings stay crossings, so the image is a parallelogram; since incidences survive the transformation, `E`, `P` and `E'` must have lined up before it too. The test confirmed this on 1,680 pictures with `AB || CD` but the other pair not parallel. In [projective geometry](wiki:Projective_geometry) the parallel case is not an exception: the missing crossing is simply a point at infinity, which the applet's `|det| &lt; 1` test reports as `NaN` instead.

Two faithful quirks: the applet's "midpoints" start at `0.3`, `0.3`, `0.5` and `0.7` of the way along their sides, and a dragged side point is clamped to stay on the side segment. The original has no Reset button and keeps the drag's grab offset; this port adds Reset and snaps a handle to the pointer, but the construction and the starting picture are the same. The original's two copies differ only in the Show names setting, which here is one button.

:::tip
Try dragging `A`, `B`, `C` and `D` into a parallelogram, then move only `K`: watch `K'`, `E` and `E'` mirror each other across `P` while the highlighted line pivots around it.
:::
