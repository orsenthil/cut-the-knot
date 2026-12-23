---
game: Six points sit on a circle, joined as a triangle with three lines across it. Can you slide the points so all three lines pass through one spot?
howToPlay: Drag a dot round the circle, or focus it and use the arrow keys to step to the next mark. Choose 10 to 36 sides with the − and + buttons.
---

Six points on a circle: three make a triangle ABC, and one line runs from each corner to one of the other points. When do the three lines all pass through a single point? Three eyes at the top open wide exactly when Ceva's product comes within 0.01 of 1, which is the signal that the lines meet. The starting 18-gon is already one of those special arrangements.

## When do three lines meet?

Let the line from A meet the opposite side BC at D, the line from B meet CA at E, and the line from C meet AB at F. [Ceva's theorem](wiki:Ceva%27s_theorem) says the three lines AD, BE, CF pass through one point exactly when a product of ratios along the sides equals 1:

> `(AF/FB) · (BD/DC) · (CE/EA) = 1`

Here D, E, F are the second meetings with the circle, so the ratios are read on the side lines with signs; the theorem still decides concurrence. Our page draws the lines themselves, and the green dot marks where they cross when they do.

## Sines instead of lengths

Divide two triangles that share a height and their areas give a ratio of bases: for a meeting point K, `AF/FB = Area(AFK)/Area(BFK)`. Write each area with the [sine](wiki:Sine) formula, `Area = ½ · side · side · sin(angle)`, and the lengths cancel down to angles only. That is the trigonometric form:

> `sin(BAD)/sin(DAC) · sin(ACF)/sin(FCB) · sin(CBE)/sin(EBA) = 1`

This product is computed from signed angles — the sign comes from which way round the rays lie. The eyes open wide when it lands within 0.01 of 1: whenever the three lines truly meet, the product is 1.

## The 18-gon, its identity, and two stubborn angles

Put the six points on a [regular](wiki:Regular_polygon) polygon and every angle at a corner is half an arc, so the angles come out as whole degrees. The starting arrangement has BAD = 30°, DAC = 70°, ACF = 30°, FCB = 50°, CBE = 80°, EBA = 20°, and Ceva's product becomes the identity the article points at:

> `sin 20° · sin 50° · sin 70° = sin 30° · sin 30° · sin 80°`

Those six angles give the identity, and snapping the classic degrees onto any other polygon from 10 to 36 sides gives concurrent lines only for the 18-gon and the 36-gon. The same picture hides two classic Langley-style puzzles: with apex angle B = 20° and lines making CAD = 60° and ACE = 50°, the angle ADE comes out 30°; and with apex angle B = 80°, a point M with MAC = 30° and MCA = 10°, the angle BMC comes out 70°. These are the [adventitious angles](wiki:Langley_Adventitious_Angles) problems, where a plain angle chase stalls but Ceva's product in sines walks straight through.

:::tip
Try this: press Show all diagonals, then slowly drag one point at a time. The concurrent arrangements are rare — the 18-gon start is one — and the green dot shows where the lines choose to meet.
:::
