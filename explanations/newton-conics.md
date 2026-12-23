---
game: "This is a picture to explore: two arms turn by fixed amounts while a point slides along a line, and where the arms meet draws a curve."
howToPlay: Drag A, B, P or Q, or drag the dot in the middle of the line to move the whole line. Change the two angles and press Trace path to draw the curve; arrow keys move a focused dot.
---

Two arms turning by fixed amounts can draw a whole curve. The surprise is that the curve always goes through the two pivots — except for one choice of angles, when it becomes a straight line.

## A point and two pencils

The point P slides on the fixed [line](wiki:Line_(geometry)) PQ. A and B stay still. From A draw the ray AP, then turn it by angle A; from B draw BP, then turn it by angle B. The two turned rays meet at X, written `X = A(AP turned by A) ∩ B(BP turned by B)`. Each turning is a fixed turn of a whole [pencil of lines](wiki:Pencil_of_lines). Because P travels along a line, the two pencils are in step: they are [homographic](wiki:Homography), which means the [cross-ratio](wiki:Cross-ratio) of any four rays is preserved. The applet starts with 30° and 60°, exactly as here.

## The conic through A and B

The original page claims that the crossings of corresponding rays of two homographic pencils lie on a [conic](wiki:Conic_section) through the two pencil vertices. The page also allows the moving point to run on any conic; this applet uses a straight line, and that is the case the logic test exercises. It tried 260 random layouts plus every pair of angles from 0° to 360° in steps of 15° (625 pairs). It fitted a conic by least squares to the crossings and measured how far each point was from the fitted curve and from A and B: in every non-exceptional case the fit passed and both vertices lay on the curve to well under half a board unit. The curve can be an oval or an open one, as the sign of `b² − 4ac` in `ax² + bxy + cy² + dx + ey + 1 = 0` shows. This is the projective-geometry theorem behind Newton's construction, not a rule that only holds for the starting picture.

## The exception the page warns about

The page adds that the line through the vertices must not correspond to itself. Here a line is unchanged by a half turn, so the exception is exactly when both angles are multiples of 180° (0°, 180° or 360°). Then the turned ray from A is still the line AP, the turned ray from B is still BP, and their crossing is just P: the whole trail lies on the given line PQ and not on a proper conic. The test checked all nine such angle pairs in the grid and 480 other boards; all collapsed onto PQ. Two small presentation changes make this easier to see on a phone: Q, which the applet places just outside its canvas, is fully visible here, and the *Trace path* button draws many crossings at once (the applet collects dots only while P is being dragged). Neither changes the construction.

## Not the other Newton theorem

Do not mix this with the applet named NewtonTheorem on the same site. That one is about a tangential quadrilateral: the centre of its inscribed circle lies on the [Newton line](wiki:Newton_line) joining the midpoints of the diagonals. This page is Newton's *construction of conics* from homographic pencils; the two results share an author and nothing else. The logic test here verifies this page's claim only.

:::tip
Try this: press Trace path, then set both angles to 180 and press it again. Watch the conic become the straight line PQ.
:::
