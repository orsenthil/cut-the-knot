---
game: "This is a drawing, not a game: the three triangle tips can end up on one straight line with the point where the long sides meet."
howToPlay: Drag the seven dots, or focus one and use the arrow keys. Tick Names, Angles or Hint, and press Show the claim to see the line.
---

Three triangles sit on a four-sided shape. Their tips move together in a surprising way: with the right angle at each tip, all three tips and the crossing point of two extended sides fall on a single line.

## One rule for all three triangles

The triangles ACP, DCQ and DBR are [similar](wiki:Similar_triangles): each is made by turning and scaling the segment it stands on. In the code the same multiplier `z = coef &times; (cos t + i sin t)` sends AC to AP, DC to DQ and DB to DR. Drag a tip and the applet measures that multiplier; drag a corner and all three tips are rebuilt with it. This is why the three triangles keep their shape as you move the picture.

## The angle at S

Let S be the crossing point of the lines AD and BC, extended if needed. The page claims that if the angle at each tip (APC, DQC and DRB) equals the angle `ASB`, then P, Q, R and S are [collinear](wiki:Collinearity). The logic test builds those triangles from scratch on a square, a rectangle, a tilted shape, a crossed shape, a dart and twelve hundred random [quadrilaterals](wiki:Quadrilateral) at five sizes: in every case where a triangle with that tip angle exists, one of the two mirror choices puts all four points on one line. For an obtuse angle at S the triangles need to be longer and thinner; the test covers those too.

## Why the tips line up

From the similarity, `angle(AP, AC) = angle(DQ, DC) = angle(DR, DB)` and `AP/AC = DQ/DC = DR/DB`. A [rotation](wiki:Rotation) about A through the first of these angles turns AC towards AP and BC towards a line parallel to PQ; the rotation about B does the same for AD and QR. Because the two sides meet at S at angle `ASB`, the two turns balance exactly: PQ and QR have the same direction. The page's proof also constructs CE parallel and equal to AD and DG parallel and equal to CB to get there.

## Quirks and additions

The original applet only draws its red dashed line when Q is within half a unit of the line through P and R. It does not check S, so the line can appear while S is elsewhere; this page says so in the status instead. Unlike its siblings, this applet puts triangles on two diagonals and one side (the first deVilliers applet puts them on all four sides and gets a parallelogram; deVilliers 2 and 3 study perpendicular bisectors of an inscriptible quadrilateral). The Show the claim button and the clamped handles are modern conveniences, not controls in the Java applet.

:::tip
Press Show the claim, then drag tip P a little: the dashed line disappears until the tip angle again matches the angle at S.
:::
