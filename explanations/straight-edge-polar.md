---
game: "This is a picture, not a game: draw a special line for a point P using only a straight edge, with no compass and no ruler marks."
howToPlay: "Drag the dots, or focus one and use the arrow keys (Shift for bigger steps). Slide A and B round the circle: the red line does not move."
---

A circle and a point `P` are given. The polar of `P` is a line that is usually built with a compass and a right angle. Here a straight edge is enough, and the circle does the rest.

## The construction

Draw two secants through `P`: one meets the circle at `A` and `C`, the other at `B` and `D`. Let `M` be where `AD` meets `BC`, and `N` where `AB` meets `CD`. The line `MN` is the [polar](wiki:Pole_and_polar) of `P`. The four lines `AB`, `CD`, `BC`, `AD` form a [complete quadrilateral](wiki:Complete_quadrangle), and its diagonal points are `P`, `M` and `N`.

## Why it works

The third diagonal `MN` cuts the other two, `AC` and `BD`, in points that are [harmonic conjugates](wiki:Projective_harmonic_conjugate) of `P`. That is the defining property of a polar, so the three diagonal points make a self-polar triangle: each side is the polar of the opposite corner. Where `MN` meets `OP` at `S`, `S` is the conjugate of `P` for the two ends of the diameter, so `OP &middot; OS = r&sup2;`: `S` is the [inverse](wiki:Inversive_geometry) of `P`. Taking `A` and `B` symmetric about `OP` shows that `MN` is perpendicular to `OP`, which is the usual polar.

## What the test confirmed

On thousands of random positions the logic test found every statement on the page true: `MN` is perpendicular to `OP`, `OP &middot; OS = r&sup2;`, moving `A` or `B` leaves `MN` where it is, the diagonals are cut harmonically, and for a `P` outside the circle `MN` meets the circle at the two points of [tangency](wiki:Tangent) (the green dots). One case the page does not mention: if `P` is the centre `O`, any two secants are diameters, `ABCD` is a rectangle and `AD` is parallel to `BC`, so there is no `M` and no polar. The picture says so instead of drawing. The names follow the applet, which calls the far end of the diameter through `P` `R`; its "Show names" box starts switched off, here it starts on.

:::tip
Drag `A` round the circle and watch `M` and `N` slide along the red line while it stays put. Then drag `P` into the circle: the red line moves outside it.
:::
