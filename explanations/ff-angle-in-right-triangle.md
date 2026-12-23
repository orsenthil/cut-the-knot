---
game: "This triangle always has a square corner at C: can you find how big the angle between the two blue lines is? There is nothing to win or lose."
howToPlay: Drag a corner, or drag inside the triangle to move it all (or press Tab, then the arrow keys). Tick the boxes to see the letters, the facts, a hint and something extra.
---

This is problem 4 of the 1995 British Mathematical Olympiad. Triangle `ABC` has a right angle at `C`. The [bisectors](wiki:Bisection) of the angles at `A` and `B` meet the opposite sides at `P` and `Q`, and `M` and `N` are the feet of the perpendiculars from `P` and `Q` to `AB`. Whatever shape you give the triangle, `&ang;MCN = 45&deg;`.

## Two kites

The right triangles `CAP` and `MAP` share the side `AP` and have equal angles at `A`, so they are [congruent](wiki:Congruence_(geometry)): `AC = AM` and `PC = PM`. That makes `ACPM` a [kite](wiki:Kite_(geometry)), and its diagonals cross at right angles: `AP &perp; CM`. In the same way `BC = BN`, `QC = QN` and `BQ &perp; CN`.

## Half of the right angle

Draw the height `CH`. It is parallel to `PM` and to `QN`. Since `PC = PM`, the triangle `CPM` is isosceles, so

> `&ang;HCM = &ang;CMP = &ang;BCM`, and likewise `&ang;HCN = &ang;CNQ = &ang;ACN`.

So `CM` halves the angle `HCB`, and `CN` halves the angle `ACH`. Those two angles make up the right angle, and `MCN` takes one half of each:

> `&ang;MCN = &ang;HCM + &ang;HCN = &ang;ACB / 2 = 45&deg;`.

The original page writes two lines of this argument wrongly. It says `&ang;CNQ = &ang;BCN` and `CQ = CN`; neither is true for any right triangle. The correct statements are `&ang;CNQ = &ang;ACN` and `CQ = QN`, as used above. The hint arcs on the picture are right.

## A hidden circle

In a kite the long diagonal cuts the short one in half at right angles. So `AP` is the perpendicular bisector of `CM`, and `BQ` is that of `CN`. Where they cross, at `L`, the distances to `C`, `M` and `N` are equal: the [incentre](wiki:Incircle_and_excircles) of `ABC` is also the [circumcentre](wiki:Circumscribed_circle) of `CMN`. By the [inscribed angle theorem](wiki:Inscribed_angle) the angle at the centre is twice the angle at `C`, so `&ang;MLN = 90&deg;`.

One step further: if `r` is the radius of the circle that fits inside `ABC`, then `MN = AM + BN &minus; AB = AC + BC &minus; AB = 2r`, and the dashed circle has radius `r&radic;2`.

## What differs from the original

As in the original, all four boxes start unticked, and when `C` crosses the line `AB` the names `A` and `B` change places. This version also keeps the corners on the picture, keeps `A` and `B` a little apart, and stops the acute angles one degree short of flat.

:::tip
Tick names and hint, then drag `C` round: the arcs with two lines and with three lines keep changing size, but one of each always adds up to the angle `MCN`.
:::
