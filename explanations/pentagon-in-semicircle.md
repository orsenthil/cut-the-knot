---
game: "Move three points on the arc and watch two lines through the perpendicular feet keep an angle that is always half of the angle at the circle's center; there is nothing to win or lose."
howToPlay: Drag X, Y or Z, or focus a point and use the arrow keys (Shift for bigger steps). Tick names, right angles or hint circles, then press New picture for a fresh one.
---

This is Problem 1 from the 2010 USAMO. The surprising part is that three freely chosen points on a [diameter](wiki:Diameter)'s semicircle force an angle relation that never changes as they move. The [live cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PentagonInSemicircle.shtml) still embeds the Java applet this port follows, and its problem statement and two solutions are unchanged.

## The construction, in the page's labels

Let `A` and `B` be the ends of the diameter and `O` its midpoint. The convex pentagon runs `A - X - Y - Z - B` along the arc. Drop perpendiculars from `Y` to the four lines `AX`, `BX`, `AZ`, `BZ`; their feet are `P`, `Q`, `R`, `S`. Extend `PQ` and `RS`: they meet at `I`, which is also the foot of the perpendicular from `Y` to `AB`. This is the [Simson line](wiki:Simson_line) of `Y` applied once to triangle `ABX` and once to triangle `ABZ`; both lines pass through that same foot `I`.

The applet's three checkboxes are *names*, *premises* (the four right-angle marks) and *hint* (the four circles on diameters `YX`, `YZ`, `YA`, `YB`, whose other intersections with the construction make the perpendicular feet visible). Names start switched off on the original page, so they do here too.

## Half of the angle at the center

The page's main claim is that the acute angle formed by `PQ` and `RS` is half of `∠XOZ`. Writing the arc angles from `B` as `tZ, tY, tX`, that says

> `angle(PQ, RS) = ∠PIS = ½(tX − tZ) = ½∠XOZ.`

The logic test swept a 17 × 17 × 17 grid of the applet's own starting ranges plus 4,000 random pictures — 8,913 valid pentagons in all. In every one, `I` lay on `AB`, both triples `P,Q,I` and `R,S,I` were collinear to within `1e-6` board units, and both angle differences stayed below `1e-7` radians. It also checked the page's two cyclic quadrilaterals: `∠PIY = ∠PAY` and `∠SIY = ∠SBY`, because `APYI` and `BSYI` have two opposite right angles ([cyclic quadrilaterals](wiki:Cyclic_quadrilateral)).

## The arc sum, and a correction to Solution 2

The first solution adds two [inscribed angles](wiki:Inscribed_angle): `∠XAY = ½ arc XY` and `∠ZBY = ½ arc ZY`, so their sum is `½ arc XZ`. The upper semicircle is 180°, so `arc AY + arc BY = 180°` while `arc AX + arc BZ = 180° − arc XZ`; subtracting gives `arc XZ` again.

Solution 2 writes `∠PIS = ∠PQY + ∠SRY − ∠RCB`. That subtraction is not always right. The two angles `QYR` and `RCB` have pairwise perpendicular sides, so they are equal *or supplementary*; when `RCB` is the supplement, the page's signed expression goes negative. For example with `X ≈ 135°`, `Y ≈ 132°`, `Z ≈ 63°` it gives `−36.07°` instead of `+36.07°`. The test confirmed the corrected acute form `|∠PQY + ∠SRY − ∠RCB| = ½∠XOZ` on all 8,913 pictures and counted the negative cases instead of hiding them. The identity `arc AY + arc BY − arc AX − arc BZ = arc XZ` itself is exact on every picture.

## What this page adds

The applet only lets you drag `X`, `Y` and `Z` and tick the three boxes; it has no reset button and no text readout. This page adds a New picture button, keyboard handles, and a live statement of the two equal angles. The applet also lets a dragged point cross below the diameter, where the pentagon is no longer convex and the claim need not hold; this page keeps that freedom but tells you when the premise has been broken. Dragging is faithful to the applet's circle projection, including its refusal to move a point clicked exactly at the center.

:::tip
Try dragging `Y` close to `X`, then close to `Z`: the two purple lines swing, but the status line keeps showing the same number for both angles. Tick hint to see the four circles behind the Simson feet.
:::
