---
game: Move the corners of a rectangle and watch two angles at its crossing stay equal; there is nothing to win or lose.
howToPlay: Drag a blue corner, or focus it and press the arrow keys (Shift for bigger steps). Tick the Show boxes to reveal the midpoint marks, the two angles, the names or the circle, and press Reset for the starting rectangle.
---

This is a puzzle of V. Proizvolov from a 1994 issue of *Quantum*, brought to the web by Alexander Bogomolny. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ProizvolovBrainteaser.shtml) still embeds the Java applet twice (the lower copy passes `ShowNames=1`), and its explanation is unchanged: this port follows that page and that code. The separate `proizvolov-game` port is a different puzzle: an arithmetic identity whose differences add to `N²`, not this rectangle.

## The angle claim

Start with a [rectangle](wiki:Rectangle) `ABCD`. Let `X` be the [midpoint](wiki:Midpoint) of `BC` and `Y` the midpoint of `CD`. The lines `DX` and `BY` meet at `P`. The page asks us to prove

> `∠XAY = ∠DPY`

The logic test measured both [angles](wiki:Angle) on a grid of rectangles and 3,000 seeded random rectangles. The largest difference was below `1e-8` radians, so the claim holds for every genuine rectangle in the drawing.

## Why the angles match

The page's proof is angle chasing. At `A` the three angles fill a right angle, and each other equality comes from a right triangle or a midpoint:

> `∠DAY + ∠XAY + ∠BAX = 90°`
> `∠CDX = ∠BAX`, &nbsp; `∠AYD = ∠BYC`
> `∠DAY + ∠AYD = 90°`, &nbsp; `∠BAX + ∠AXB = 90°`

In the quadrilateral `X-C-Y-P` the four interior angles add to `360°`, so `∠XPY = 360° - 90° - ∠BYC - ∠CXD = 90° + ∠DAY + ∠BAX`. Since `D`, `P` and `X` lie on one line, `∠DPY = 180° - ∠XPY = 90° - ∠DAY - ∠BAX`, which is exactly `∠XAY`. Every intermediate equality in that chain was checked over the same sweep of rectangles.

## The circle: one wrong claim, one true one

The page's last sentence says the problem is equivalent to `A`, `X`, `P`, `Y` being concyclic. **That is false.** For a rectangle of width `w` and height `h`, the circle through `A`, `X` and `Y` has value `-(w²+h²)/9` at `P`, never zero; `P` lies inside that circle. Equal angles seen from the same side of the chord `XY` do not make a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) unless the two angles are equal as inscribed angles, and here they are supplementary.

The *extra* checkbox reveals the circle the applet really draws. It is the circle through `A`, `S` and `T`, where `S = AY ∩ DX` and `T = AX ∩ BY`; `P` is on this one, while `X` and `Y` are not. The test confirms that concyclicity over the whole sweep. One harmless applet quirk remains: `GetCircle` takes the average of the three distances from the centre to `A`, `S` and `T` instead of just one of them; on a true circle they agree.

## What dragging does

The applet keeps the shape a rectangle: moving `A` also sets `B`'s height and `D`'s left position, and similarly for the other three corners. It also refuses to rebuild the picture once `AB` or `AD` is shorter than two units; the old points stay on screen until you pull the corners apart. This port keeps both behaviours, adds a Reset button the applet does not have, and keeps the four original Show boxes with their original defaults (names on, the rest off).

:::tip
Try Show premise, then Show statement and Show extra: the tick marks say which sides are equal halves, the arcs show the equal angles, and the circle through `A`, `S`, `T` and `P` appears on top.
:::
