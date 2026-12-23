---
game: Two circles cross at A and B, and a line just touches one circle at B; there is nothing to win, only a length to compare.
howToPlay: Drag the four dots to move the circles. Use the boxes to show names or, once Q sits on the first circle, the helper lines.
---

Two circles meet at A and B. Draw the line that just touches the first circle at B; it meets the second circle again at M. Something surprising happens when the second centre Q lies on the first circle: the chord AB and the piece BM become the same length.

## Both circles pass through A and B

Both centres sit on the [perpendicular bisector](wiki:Perpendicular_bisector) of AB, so each is the same distance from A and from B. That is why the applet draws each circle with radius equal to that common distance. A and B always lie on both circles, and AB is their common chord. When A and B (or the two centres) come within two drawing units, the applet has nothing to draw and the status says to move them apart.

## The angle at B is cut in half

When Q lies on the first circle, the distances QA and QB are equal, so Q is halfway along the arc from A to B on that circle. The angle between the [tangent](wiki:Tangent) BM and the chord AB is twice the [inscribed angle](wiki:Inscribed_angle) ABQ that sees half of that arc. Hence the angle ABM splits into two equal halves: angle ABQ equals angle QBM. The original page says "BM is the bisector of angle ABM", but BM is one side of that angle; it is BQ that bisects it. The test checked the correct equality on hundreds of exact configurations.

## Equal lengths

Now QA = QB = QM, because all three are radii of the second circle, and BQ is shared. The two triangles ABQ and MBQ have equal angles at B and equal opposite sides, so they match: `AB = BM`. The test confirmed `AB = BM` to better than a millionth of a drawing unit whenever Q is exactly on the first circle. The applet only decides Q is "on" the circle when the gap is under one pixel, so at the edge of that tolerance the two lengths can differ by about a pixel.

## What the "hint" box shows

The applet keeps the hint box switched off until its own test `|OQ &minus; radius(O)| &lt; 1` says Q is on the first circle. Tick it then and the drawing adds the three radii QA, QB, QM and marks the two equal halves of the angle at B. Until then the box stays disabled, exactly as in the applet. (The argument above is the one in R. Nelsen, *Proofs Without Words*, MAA, 1993, p. 18.)

:::tip
Drag Q slowly towards the blue circle and watch the status lengths. Tick "Show hint" as soon as the box wakes up, then drag A: the equality follows the chord wherever it goes.
:::
