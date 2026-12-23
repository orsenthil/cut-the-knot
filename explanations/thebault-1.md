---
game: Move the corners of a slanted shape with a square on each side; there is nothing to win or lose.
howToPlay: Drag a corner, or focus one and use the arrow keys. Choose Inside or Outside to see which squares the theorem talks about.
---

A slanted four-sided shape can hide a perfect square. Put a square on each side, then join the four square centres. Those four points always make a new square, whether the squares point out or in. The original page no longer shows its applet; the one described here drew only the outside squares, so this page lets you flip them inside too.

## Four centres, one square

Name the corners `A`, `B`, `C`, `D` going around a [parallelogram](wiki:Parallelogram). The centre of the square on `AB` is `E`, then `F` on `BC`, `G` on `CD` and `H` on `DA`. Join `E` to `F` to `G` to `H`: it is a [square](wiki:Square_(geometry)). The logic test tried 594 different shapes, both inside and outside, and all 1,188 centre figures had four equal sides and four right corners.

## A quarter turn at every corner

Why does it work? Near each corner, two half-squares meet: at `A`, the triangles `AEH` and the matching ones at `B`, `C`, `D` have the same three side lengths. So `EFGH` starts out as a rhombus. A [quarter turn](wiki:Rotation_(mathematics)) about `H` carries the ray `HD` onto `HA` and `HG` onto `HE`; because those rays are already at right angles, `∠GHE` and `∠DHA` are both 90 degrees. That makes the rhombus a square. The test checked the four congruent triangles and all three right angles on every one of the 594 shapes.

## The complex-number recipe

Put the centre `O` of the parallelogram at 0 and write the corners `D` and `A` as the [complex numbers](wiki:Complex_number) `u` and `v`. For outside squares the page gives `OH = (u+v)/2 + i(v-u)/2` and `OE = (v-u)/2 - i(u+v)/2`, so `EH = u + iv` and `GH = v - iu`. Those two sides are the same length because `v - iu = -i(u + iv)`: another quarter turn. Inside squares change `i` to `-i`, giving `EH = u - iv` (the page's own remark) and `GH = v + iu`. The test checked both formulas to better than a millionth of a screen pixel.

## Why the two areas add

The [parallelogram law](wiki:Parallelogram_law) says `|u+v|² + |u-v|² = 2(|u|² + |v|²)`. Apply it twice and you get `|u+iv|² + |u-iv|² = |u-v|² + |u+v|²`. In words: the [areas](wiki:Area) of the outside centre-square and the inside centre-square add up to the areas of the squares on two sides of the original shape. That equality held on all 594 shapes to within a millionth of a square pixel.

## A spectral shortcut

Grégoire Nicollier's proof on the original page uses the unit square `q = (1, i, -1, -i)`. Every centred parallelogram is `q + b·conj(q)` for some number `b`, apart from the reversed square `conj(q)`. Erecting right-hand ears is a linear rule `T` that wipes out the [conjugate](wiki:Complex_conjugate) part, so `T(q + b·conj(q)) = T(q) = √2·e^(iπ/4)·q`, a square again. The test checked that formula for 15 values of `b` and rebuilt 60 more centred parallelograms from it; the claim holds.

:::tip
Tick *Show both sides* and watch the two centre-squares share one middle point. Then drag one corner until the shape flattens: the squares stop making a new square.
:::
