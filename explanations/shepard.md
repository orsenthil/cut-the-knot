---
game: Two flat shapes look quite different, but one is just the other turned around; the dot O shows how.
howToPlay: Drag the dots A and E, or change the sliders and tick the boxes. Watch how the shapes, their legs and O change together.
---

Two shapes can look so different that we refuse to believe they are the same. Here the drawing really does use one shape twice: the sliders only choose how far each copy is turned.

## How the two shapes are built

Let `H` and `W` be the board's height and width. The applet puts `A = (30, H/2)` and `E = (W/2, H&nbsp;−&nbsp;⌊W/3⌋)`, with side limits `MaxL = ⌊3H/5⌋` and `MaxW = ⌊W/3⌋`. Write `L = MaxL·length/100` and `S = MaxW·width/100`. In screen coordinates the sides from A are

> `AB = L(sin β, −cos β)` &nbsp;and&nbsp; `AD = S(cos α, sin α)`,

while the sides from E are `EF = L(cos α, −sin α)` and `EH = S(sin β, cos β)`. The other two corners complete each [parallelogram](wiki:Parallelogram). Both copies therefore have the same two side lengths and the same included angle, `90° − β + α`. The logic test checks all four side pairs and both diagonals for all 327,795 slider settings: the two shapes are always the same shape.

## One turn carries the whole shape

The extra turn from AD's direction to EH's direction is `(90° − β) − α`, so a [rotation](wiki:Rotation) by

> `θ = 90° − α − β` degrees

about O sends A to E, B to F, C to G and D to H. The sliders run from 0 to 40, so `θ` runs from 90° down to 10°. That is why the shapes look most unlike each other at `α = β = 0`, when one stands upright and the other lies flat: the turn is a full quarter. The test rotates all four corners about O for every setting and finds them exactly on their partners.

## Where O sits, and a correction

O is equidistant from A and E and from D and H, so it lies on the [perpendicular bisector](wiki:Perpendicular_bisector) of each segment, at their crossing. The applet's intersection routine returns NaN when the two lines' determinant is less than 1; with these slider ranges that never happens, and the test confirms a finite O in every case. Then `AO = EO`, `DO = HO` and `AD = EH`, so triangles ADO and EHO agree by side-side-side. Adding the same angle DOE to the equal angles at O gives `∠AOE = ∠DOH`, also checked for every setting.

**Correction to the original page:** it adds that if the two bisectors coincide, "the lines AE and DH intersect at the center of rotation". Two segments with the same direction lie on parallel lines and need not meet at all — for example A = (0,0), E = (2,0), D = (0,3), H = (2,3) share the bisector `x = 1`, while AE and DH never cross. Even when such lines do meet, one line's worth of points is not enough to name the centre. This case is outside the applet's slider range anyway, since its turn is never 0° or 180°.

## Why the picture fools us

Shepard's illusion is about [depth perception](wiki:Depth_perception): adding legs makes the two shapes read as table tops seen from different directions, which makes the equal shapes look unequal. The legs here are drawn as simple sloping polygons so the idea stays visible; the parallelogram geometry and O are the applet's own. The explanatory embed on the original page passes `show=1`, which is why the hint starts on here.

:::tip
Set both tilts to zero and the legs to 70. Then make the tilts 40: the same two shapes now nearly line up, and the turn shrinks from 90° to 10°.
:::
