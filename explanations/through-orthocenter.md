---
game: "Drag the three blue triangle corners or the red point around the circle and watch the three reflected green dots stay on one straight line through the triangle's height meeting point. There is nothing to win or lose."
howToPlay: Drag any coloured dot around the circle, or focus it and use the arrow keys. Tick the boxes to show the labels, altitudes, Simson line, halved segment, or proof hint, or press Reset to start again.
---

Pick any point `P` on the [circumcircle](wiki:Circumcircle) of triangle `ABC` and reflect `P` across all three side lines to get `Pa`, `Pb`, and `Pc`. Those three reflections always lie on a single straight line &mdash; and that line always passes through the [orthocenter](wiki:Orthocenter) `H` of triangle `ABC`. (The original cut-the-knot page calls this *Reflections of a Point on the Circumcircle*, citing Coxeter &amp; Greitzer and Honsberger; it has a minor typo saying &ldquo;circumcenter&rdquo; where it means &ldquo;circumcircle&rdquo;.)

## From the Simson line by doubling

Drop perpendiculars from `P` to the three side lines `BC`, `AC`, and `AB`, landing at feet `Ta`, `Tb`, and `Tc`. Because `P` lies on the circumcircle of `ABC`, those three feet are always collinear on the [Simson line](wiki:Simson_line) of `P`.

Each reflection simply doubles the perpendicular step from `P`: `Pa = P + 2(Ta &minus; P)`, and similarly for `Pb` and `Pc`. That is a [homothety](wiki:Homothety) (scaling) centered at `P` with ratio `2`. Scaling a straight line produces a parallel straight line, so `Pa`, `Pb`, and `Pc` immediately lie on one line parallel to `TaTbTc`.

## Why the orthocenter lies on the same line

To prove `H` lies on line `PaPbPc`, it is enough to show that `HPb &parallel; TaTb`. Let `Hb` be the foot of the altitude from `B` to `AC`, and let `Kb` be the reflection of `H` across `AC` (a classic fact puts `Kb` right on the circumcircle of `ABC`). Tick **hint** to highlight the four equal angles (in directed angles modulo `180&deg;`, they stay equal no matter which arc `P` sits on):

> `&ang;TaTbP = &ang;TaCP` &nbsp;(cyclic quad `PTaTbC`, diameter `PC`)
> `&ang;BKbP = &ang;KbHPb` &nbsp;(`HPb` is the reflection of `KbP` in `AC`)
> `&ang;BKbP = &ang;BCP` &nbsp;(inscribed angles on arc `BP`)

Chaining the three equalities gives `&ang;TaTbP = &ang;PbHHb`. Because `PTb` and `HHb` are both perpendicular to `AC` (hence parallel), the other pair of sides must be parallel too: `HPb &parallel; TaTb`. Thus `H` sits on the reflection line `PaPbPc` for every triangle and every point `P` on its circumcircle.

## The halved-segment corollary

Now run the homothety in reverse, scaling by `1/2` from center `P`. Every point on line `PaPbPcH` lands on the Simson line `TaTbTc`. In particular, the orthocenter `H` maps to the midpoint `T = (P + H) / 2`, so the Simson line of `P` always bisects the segment `PH`. Our logic test verifies all four angle identities, the collinearity of `Pa, Pb, Pc, H`, and the bisection of `PH` across 120 acute, right, obtuse, and boundary configurations.

:::tip
Tick **altitudes**, **simson**, and **halved segment** together, then drag `P` all the way around the circle: watch the red segment `PH` sweep while its midpoint `T` stays glued to the blue Simson line and `H` stays glued to the green reflection line.
:::
