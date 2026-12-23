---
game: "Drag the corners of the triangle and watch the four points `B`, `C`, `C'`, and `B'` stay on a single green circle. There is nothing to win or lose."
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show or hide the labels, the construction, the green circle, or the hint, or press Reset to start again.
---

Three simple reflections inside any triangle always land two new points `B'` and `C'` on sides `AB` and `AC` so that the four points `B`, `C`, `C'`, `B'` share a single [cyclic quadrilateral](wiki:Cyclic_quadrilateral). The puzzle comes from *The College Mathematics Journal* (Problem 909, by Francisco Javier Garc&iacute;a Capit&aacute;n).

## The three reflections

Let `I` be the [incenter](wiki:Incenter) of triangle `ABC`, let the angle bisector `AI` meet side `BC` at `L`, and let `X` be the point where the incircle touches `BC` (so `IX &perp; BC`). First reflect `L` across `X` to get `D` on line `BC`. Then reflect `D` across the angle bisectors `BI` and `CI` to get `B'` and `C'`. Because `BI` reflects line `BC` onto line `AB`, point `B'` always lies on line `AB`; similarly `C'` always lies on line `AC`. Because `I` sits on all three reflection axes (line `IX`, line `BI`, and line `CI`), all four points `L`, `D`, `B'`, and `C'` stay the exact same distance from `I`:

> `IL = ID = IB' = IC'`

## Chasing the angles

Write `&alpha;`, `&beta;`, `&gamma;` for angles `BAC`, `ABC`, `ACB` (so `&alpha; + &beta; + &gamma; = 180&deg;`). In triangle `ABL`, `&ang;ALB = 180&deg; &minus; &alpha;/2 &minus; &beta; = &gamma; + &alpha;/2`. Since `IX` is the perpendicular bisector of `LD`, triangle `ILD` is isosceles with `&ang;ILD = &ang;IDL`. Whether `D` falls to the left or right of `L` (depending on whether `AC &gt; AB` or `AC &lt; AB`), when `D` lies inside segment `BC` the two angles at `D` along `BC` are always:

> `&ang;IDB = &beta; + &alpha;/2` &nbsp; and &nbsp; `&ang;IDC = &gamma; + &alpha;/2`

(The original cut-the-knot page assumed `AC &gt; AB` when writing `&ang;IDL = &gamma; + &alpha;/2` &mdash; on the applet's own starting triangle `AC &lt; AB`, so `&ang;IDL = &ang;IDB = &beta; + &alpha;/2` &mdash; and had a small typo writing `&ang;IDB = &beta; + &alpha;` instead of `&beta; + &alpha;/2`.)

Reflecting across `BI` and `CI` gives `&ang;IB'B = &ang;IDB = &beta; + &alpha;/2` and `&ang;IC'C = &ang;IDC = &gamma; + &alpha;/2`, so their supplements are `&ang;AB'I = &gamma; + &alpha;/2` and `&ang;AC'I = &beta; + &alpha;/2`. Those two opposite angles sum to `&alpha; + &beta; + &gamma; = 180&deg;`, which makes quadrilateral `AB'IC'` cyclic (the dashed red circle shown by **hint**).

## Antiparallel lines and the green circle

Since `AB'IC'` is cyclic, `&ang;B'IC' = 180&deg; &minus; &alpha;`. Together with `IB' = IC'`, isosceles triangle `IB'C'` has base angles `&ang;IB'C' = &ang;IC'B' = &alpha;/2`. Subtracting gives:

> `&ang;AB'C' = (&gamma; + &alpha;/2) &minus; &alpha;/2 = &gamma;` &nbsp; and &nbsp; `&ang;AC'B' = (&beta; + &alpha;/2) &minus; &alpha;/2 = &beta;`

That means segment `B'C'` is [antiparallel](wiki:Antiparallel_(mathematics)) to `BC` with respect to angle `A`: triangles `AB'C'` and `ACB` are similar in reversed order, so `AB &middot; AB' = AC &middot; AC'`. By the converse of the power-of-a-point theorem (or because opposite angles `&ang;B'BC + &ang;B'C'C = &beta; + (180&deg; &minus; &beta;) = 180&deg;`), the four points `B`, `C`, `C'`, `B'` are always concyclic. Even if you drag a corner so far that `D` leaves segment `BC`, directed angles still keep both `AB'IC'` and `BCC'B'` cyclic.

:::tip
Tick **hint** to see the dashed red circle through `A, B', I, C'` and the double tick marks showing `ID = IB' = IC'`. Then drag `A` horizontally until `AB = AC`: watch `L`, `X`, and `D` merge at the midpoint of `BC` while `B'C'` becomes parallel to `BC`.
:::
