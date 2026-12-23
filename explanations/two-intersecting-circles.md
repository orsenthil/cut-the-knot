---
game: "This is a picture, not a game: two circles cross at C and D, and a line through C cuts them again at A and B."
howToPlay: Drag A, B, C or D, or focus a point and use the arrow keys. Tick the boxes to show the names or the hint lines.
---

The dashed circle looks as if it might cross line AB anywhere. In fact it crosses at C and at exactly one other point: T, the midpoint of AB. Drag the points and T stays on the dashed circle, wherever they go.

## The circle centred at O through C and D

Let P be the centre of the circle through A, C and D, and Q the centre of the circle through B, C, D. Both P and Q are the same distance from C as from D, so the line PQ is the [perpendicular bisector](wiki:Perpendicular_bisector) of CD. O, the midpoint of PQ, lies on that line too, so `OC = OD`: the circle centred at O with radius OC passes through both C and D, as well as through T, as the next steps show. It is the [circumcircle](wiki:Circumcircle) idea twice over: P and Q are the circumcentres of triangles ACD and BCD.

## Feet from the centres are midpoints

Drop a perpendicular from P to line AB and call the foot Y. Line AB is the line AC, a [chord](wiki:Chord_(geometry)) of the circle centred at P, and a perpendicular from the centre to a chord halves the chord, so Y is the [midpoint](wiki:Midpoint) of AC. The same way, the foot Z from Q is the midpoint of BC. Call the foot from O simply X. Because O is the midpoint of PQ, X is the midpoint of YZ. Writing T for the midpoint of AB, `X = (Y + Z)/2 = (A + B + 2C)/4 = (T + C)/2`: X is the midpoint of CT. (X is not the midpoint of AB, except in the special case below.) The hint lines show OX, PY and QZ.

## Why T lies on the dashed circle

OX is perpendicular to AB at X, and X halves CT, so the right triangles OXC and OXT match exactly: `OT² = OX² + XT² = OX² + XC² = OC²`. Hence `OT = OC` and T is on the circle centred at O. A line meets a circle in at most two points, so this circle meets line AB at C and at T and nowhere else. Nothing in the argument cares whether C sits between A and B or outside the segment AB, so the conclusion is the same for every ordering of A, B and C on their line.

## When the picture breaks down

The two original circles need A, B and C to be distinct points on their line and D off that line: if D sits on line AB, or a point is repeated, a circle through A, C, D or B, C, D is not defined and no circle is drawn. One more special case: if C is itself the midpoint of AB then T = C, the two meetings of the dashed circle with the line coincide, and X = C = T.

:::tip
Drag C past B so it falls outside segment AB, then drag D close to line AB and watch P and Q race away: T is still on the dashed circle.
:::
