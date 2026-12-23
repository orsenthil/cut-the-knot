---
game: Move the four corners of a quadrilateral on a circle and watch four special points stay on one straight line; there is nothing to win or lose.
howToPlay: Drag A, B, C or D, or focus a point and press the arrow keys (Shift for bigger steps). Press Names, Statement or Hint to change what you see, and Reset to start again.
---

Move a corner of a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) and four seemingly unrelated points refuse to leave one line. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PascalInQuadrilateral.shtml) still embeds the Java applet this port follows; the problem is due to Darij Grinberg and the short proof to Jean-Pierre Ehrmann.

## The four points on one line

Given `A B C D` on a circle with centre `O`, draw the line through `B` at right angles to `BD` and the line through `C` at right angles to `AC`; call their crossing `E`. Do the same at `D` and `A` to get `F`. Let `X = AB ∩ CD`. The page claims that `O`, `E`, `F` and `X` are [collinear](wiki:Collinearity). The logic test measured the distance of `X` and `O` from the line `EF` on 1,518 valid positions: every value stayed below `1e-6` of the board scale. If `AB` and `CD` are parallel, `X` runs off to infinity; the applet's own routine returns `NaN` when the determinant is below `1`, and this port keeps that behaviour and hides the dot.

## A parallelogram with the circle's centre

The four perpendiculars meet in four corners: `E`, `F`, `G` and `H`. They form a [parallelogram](wiki:Parallelogram) because opposite sides are both perpendicular to `AC` or both perpendicular to `BD`. Its diagonals `EF` and `GH` share a midpoint, and that midpoint is `O`. This was checked on the same 1,518 pictures: both midpoints matched `O` to `1e-5` board units. So `O` lies on `EF` and is exactly its midpoint, which is the page's stronger claim.

## The hexagon behind X

Take the [antipodes](wiki:Antipode) `A'` and `D'`, and apply [Pascal's theorem](wiki:Pascal%27s_theorem) to the hexagon `A B D' D C A'`. Its three opposite-side crossings are `X = AB ∩ DC`, `BD' ∩ CA' = E`, and `D'D ∩ A'A = O`; the test found all three on the `EF` line. The page says the theorem puts `E`, `F` and `X` on Pascal's line; strictly it gives `X`, `E` and `O`, and `F` joins them because `O` is the midpoint of `EF`. When `D'` happens to be `B`, the hexagon has two equal vertices and this proof degenerates, though the collinearity still holds.

Two faithful applet quirks: the radius is the average of the three distances from the computed centre to `A`, `B` and `C` rather than one exact distance, and dragging `A`, `B` or `C` re-snaps `D` along the line `CD` to the new circle. The original has no Reset button or clamped handles; both were added here so a phone can restore the starting picture and no point can be lost off the board.

:::tip
Press Hint to draw the hexagon `ABD'DCA'` in red, then drag `D` around the circle and watch the blue line swing while `O` stays at the middle of `EF`.
:::
