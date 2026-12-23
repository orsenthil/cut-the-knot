---
game: Drag the four corners of a shape and watch two new shapes appear from the halfway lines of its sides; there is nothing to win or lose.
howToPlay: Drag A, B, C or D, or focus one and press the arrow keys (Shift for bigger steps). Press the switches to show lines, circles or names, choose one or two rounds, and press Reset to start again.
---

Move one corner of a four-sided shape and the bisectors of its sides move too. Do the same again and the last shape has the same angles as the first — even though nothing in the drawing was copied by hand. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PerpBisectQuadri.shtml) still embeds this applet and carries the whole story, from Josef Langr's 1953 problem to Bennett's 1997 solution and King's later improvements.

## One round: lines that become corners

A [perpendicular bisector](wiki:Perpendicular_bisector) of `AB` is the line through the midpoint of `AB` at right angles to it. The bisectors of `AB` and `AD` meet at `A₁`, which is the centre of the circle through `A, B, D`. Likewise `C₁` is the centre of the circle through `B, C, D`. Both circles pass through `B` and `D`, so the line `A₁C₁` is itself the perpendicular bisector of the diagonal `BD`. Turn on Circles and Diagonals to see this; the logic test checked all four circumcentres and this bisector on 1,601 quadrilaterals.

## Two rounds: the same shape again

The same argument on the first new shape says that `B₂D₂` is the perpendicular bisector of `A₁C₁`, and so `BD` is parallel to `B₂D₂`. The sides match up in parallel pairs as well: `A₂D₂` is perpendicular to `A₁D₁`, which is perpendicular to `AD`. Equal angles and parallel sides make `A₂B₂C₂D₂` [similar](wiki:Similarity_(geometry)) to `ABCD` — in fact it is a [homothety](wiki:Homothetic_transformation), sometimes with a negative factor, so the copy is turned halfway round. The page asks for the ratio of similitude but never gives a number: the test found one common ratio for all four sides of each picture, but it changes with the shape (roughly 0.0003 to 84 in these samples). There is no universal constant to find.

## When the drawing collapses

King's two improvements make Bennett's argument safe. If `ABCD` is not cyclic, the first new shape does not collapse: its four corners stay distinct and no three line up. And that first shape is never cyclic, so the second round is legal too. The test confirmed both on the well-spaced samples. At the edge, the page is right that a cyclic `ABCD` collapses `A₁B₁C₁D₁` to a single point — the common [circumcircle](wiki:Circumcircle) centre. When two bisectors are parallel, the applet's own intersection routine returns NaN and this port hides the missing corners.

## Applet quirks kept here

The applet numbers its first new corners one step around the ring from the page (its `A₁` is the page's `D₁`); this port uses the page's names so the claims above read correctly, and the test checks the rotation separately. The original draws each bisector several times when two rounds are chosen — the same four lines, just overdrawn — and takes the average of three centre-to-corner distances as a circle's radius. It has no Reset button or clamped handles; both were added here so a phone can restore the starting picture and no corner can be lost off the board.

:::tip
Choose Two iterates and Diagonals, then drag `D`: the dashed lines keep meeting at right angles while the red copy holds the shape of the original, even as it grows or shrinks dramatically.
:::
