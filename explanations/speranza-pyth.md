---
game: "This is a moving picture, not a game: the two smaller squares on a corner-shaped triangle always fill as much room as the big square."
howToPlay: Drag the three big dots, or use the arrow keys. Tick the boxes to show names, a hint and colours.
---

This proof of the [Pythagorean theorem](wiki:Pythagorean_theorem) is due to Gaetano Speranza. The right angle is at C. Write `a = BC`, `b = CA` and `c = AB` for the sides, and `Qa`, `Qb`, `Qc` for the squares on them (and for their areas). The aim is `Qa + Qb = Qc`.

## Lay the long side along a short one

Stretch BC past C to a point B&prime; with `BB&prime; = AB = c`. Then ABB&prime; is an [isosceles triangle](wiki:Isosceles_triangle), so its height BH is also a median: H is the middle of AB&prime;. A square on BB&prime; is exactly as big as `Qc`, but it stands straight, with its sides parallel to the legs of ABC.

## A height with two descriptions

Let `h` be the distance from H down to the line BB&prime;. H is halfway from A to B&prime;, so it is half as far from that line as A is: `h = b/2`. Its foot is also halfway from C to B&prime;. With `m = (c &minus; a)/2`, the foot cuts BB&prime; into pieces of lengths `a + m` and `m`.

The triangle BHB&prime; has a right angle at H, so the [geometric mean theorem](wiki:Geometric_mean_theorem) (two [similar triangles](wiki:Similarity_(geometry)), no Pythagoras needed) gives

> `h&sup2; = (a + m)&middot;m = am + m&sup2;`

## Nine pieces

The dashed lines cut the square on BB&prime; into the square `Qa`, four rectangles `R` measuring `a` by `m`, and four little squares `Q` measuring `m` by `m`. So

> `Qc = Qa + 4R + 4Q = Qa + 4am + 4m&sup2; = Qa + 4h&sup2; = Qa + Qb`

since `4h&sup2; = (2h)&sup2; = b&sup2;`. Speranza&rsquo;s own remark is that every area he works out has its sides parallel to the legs: the only slanted side of ABC, the hypotenuse, has been swung down onto one of them. The slanted lines AB&prime; and BH are still needed, but only to compare lengths.

## What was checked, and what differs

The logic test confirms the page&rsquo;s statements for all 40,000 triangles with whole-number legs from 1 to 200: H is the middle of AB&prime;, `h = b/2`, `h&sup2; = (a + m)m`, the nine pieces fill the square on BB&prime; without gaps or overlaps, and `Qa + Qb = Qc`. As in the original, A moves only up and down, B only left and right, and C carries both along, so the angle at C stays square. Unlike the original, a corner stops before the picture would leave the board; a flat triangle shows no construction (the original left the last drawing behind); pieces too small to hold a name go without one; and Reset is new.

:::tip
Tick Colour, then make `a` very short. The little squares `Q` grow: how large can `4Q` get compared with `4R`?
:::
