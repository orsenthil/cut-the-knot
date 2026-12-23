---
game: Slide point M onto point C so the line from B cuts the corner into two parts, one twice as big as the other.
howToPlay: Drag A, B or M, or focus a point and use the arrow keys (Shift moves further). Tick Names to show or hide the letters.
---

Cutting a corner into three equal parts is called [angle trisection](wiki:Angle_trisection). Here nothing is measured off in advance: a point slides until two marks coincide, and the geometry then forces the line from B to split the angle in the ratio 2 : 1. Drag M slowly and watch D and C chase each other around the two circles.

## Two equal lengths make two isosceles triangles

Point D lies on the circle centred at A with radius AB, so `AD = AB`. Point C lies on the circle centred at D with radius DB, so `DC = DB`, and C sits on the line BM. When the sliding point M arrives at C, the second equality becomes `DM = DB` as well. So triangle ABD is [isosceles](wiki:Isosceles_triangle) with AB = AD, and triangle BDM is isosceles with DB = DM. Equal sides give equal base angles: `∠ABD = ∠ADB` and `∠DBC = ∠DMB`.

## The outside angle counts 2 to 1

Let the small piece at B be `∠DBC`. In isosceles triangle BDM the two base angles are both that small piece, so the angle at D is `∠BDM = 180° − 2·∠DBC`. But A, D and M lie on one straight line with D between A and M, so this same angle at D is an outside angle of triangle ABD: by the [exterior angle theorem](wiki:Exterior_angle_theorem) it equals `∠ABD + ∠BAD`. Triangle ABD is isosceles, so `∠BAD = 180° − 2·∠ABD`. Putting the two expressions for `∠BDM` together:

> `180° − 2·∠DBC = ∠ABD + (180° − 2·∠ABD) = 180° − ∠ABD`

Hence `∠ABD = 2·∠DBC`, and since the ray BD lies inside angle ABC, `∠ABC = ∠ABD + ∠DBC = 3·∠DBC`. The marks 2 and 1 at B are exactly these two pieces.

## Two meetings can mislead

The counting above needs its side conditions: D must lie between A and M, and BD must lie inside angle ABC. This holds only when those conditions hold, and a meeting of M and C is not by itself enough. For an angle below 45° there is a second, nearer meeting with M between A and D: M and C coincide and DM = DB still holds, but `∠ABD` is not twice `∠DBC` and `∠ABC` is not three times `∠DBC`, because the outside-angle step changes direction. For an angle of 135° or more there is no far meeting on the ray BM at all, apart from the collapsed position with M at B; the far split would need the angle at A of triangle ABD to be zero or negative. And a meeting within one board unit makes the split only as exact as that small gap.

## Sliding is a stronger tool

Moving M until it lands exactly on C is a [neusis](wiki:Neusis_construction) step: a sliding, fitting move, in the family of marked-ruler constructions. It is stronger than circles and an unmarked straightedge. With [compass and straightedge alone](wiki:Compass-and-straightedge_construction) a general angle cannot be trisected at all, so the slide is doing real work here: repeating the choices for D and C settles closer and closer, but the exact meeting is reached by the sliding itself, not by a finite sequence of plain circle and line meetings.

:::tip
Start with M far out on the ray BM and step M onto C again and again: the gap shrinks quickly. Then drag B so the angle exceeds 135° and try to slide M along the ray — the marks never meet.
:::
