---
game: "Fold a paper corner so its edge just touches the circle, and the little piece that sticks out is exactly the circle's radius."
howToPlay: Drag X along the right edge and O along the diagonal, or focus a dot and use the arrow keys (Shift for bigger steps). Press Reset to start over; Show names and Show hint add labels and clues.
---

This is a [sangaku](wiki:Sangaku), a Japanese temple puzzle about finding a circle's radius with nothing but folding. The live cut-the-knot page now shows a GeoGebra sketch rather than the Java applet: an archived 2012 copy of the same page embeds `CODE="RadiusByPaperFolding"`, and the text of both copies carries the claims below. The logic test checks them over the whole folding range.

## Fold the corner over

Put the square at `A(0,1), B(1,1), C(1,0), D(0,0)` and let `X` slide on the right edge `BC`. Folding `A` onto `X` makes the crease `AT` the [perpendicular bisector](wiki:Perpendicular_bisector) of `AX`. The old edge `AD` lands on the line `XP`, one whole side long: `XN = AD = 1`. The test reflects `D` in the crease and lands exactly on `N` at every tested fold.

## The small triangle at C

Write `k = BX/BC`. The point where the folded edge crosses `CD` gives `CP = 2k/(1+k)`, and the right triangle `XCP` has `XC = 1-k` and `XP = (1+k²)/(1+k)`. Its [inradius](wiki:Inradius) is `(a+b-c)/2`, which works out to `(1+k²)/(1+k) - k(1-k)/(1+k)` — in other words `NP = 1 - XP = k(1-k)/(1+k)`. All four formulas were checked for 990 values of `k`.

## Why the flap is the radius

The circle sits in corner `C`, its centre `O` on the diagonal and its radius `r` equal to its distance from both edges. When the folded edge `XP` just [touches](wiki:Tangent) that circle, the circle is the incircle of `XCP`, so `r = NP`. Another way to see it: the perimeter is `CP + XP + XC = CD + BC = 2`, the semiperimeter is `1`, and `r = s - XP = 1 - XP = NP`. The applet's half-pixel highlight fires at this match, with the same half-pixel tolerance for near misses. Following the formula all the way, the largest radius a fold can measure is `3 - 2√2` of a side, at `k = √2 - 1`; a larger circle cannot be matched, which the test confirms.

## The two hidden unit circles

The page also gives a picture-proof. A circle of radius `1` centred at `X` touches the opposite edge `AD`; by symmetry the unit circle centred at `A` touches `XP` at `K`. It is the [excircle](wiki:Incircle) of `XCP` opposite `C`. Equal tangents give `XK = XB = k` and `PK = PD = (1-k)/(1+k)`. The test also confirms the tablet's last step: `NMP` is right-angled at `N` with `NM = DM`, so `r = NP` follows without any algebra.

:::tip
Try dragging O out until the circle is larger than `3 - 2√2` of a side: then no fold of the corner can reach it.
:::
