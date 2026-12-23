---
game: Wind a coloured line around a doughnut shape; there is nothing to win or lose.
howToPlay: Move the two winding sliders to change the path, tick the boxes to show or hide each part, and drag the small view handles or nudge them with the arrow keys (Shift for bigger steps).
---

A curve can wrap around a doughnut in two different directions at once. The applet this page follows uses a pair of whole numbers to say how many turns to make in each direction, and draws the path for you.

## The page's three formulas

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PaTorusKnot.shtml) still embeds the Java applet, and its text gives the surface of a [torus](wiki:Torus) as a [parametrised surface](wiki:Parametric_surface):

> `x = (R + r cos v) cos u`
> `y = (R + r cos v) sin u`
> `z = r sin v`

The page says both `u` and `v` run from `0` to `2π`. The logic test checked all three formulas on a 121 x 121 lattice of those angles and on 5,000 random pairs: every point satisfied `(√(x²+y²) − R)² + z² = r²` to better than `1e-12`, and no sampled angle left the stated interval. That equation is the exact way to say "the point is on the torus".

## What the two numbers count

The page defines the curve with one parameter, `u(t) = Ut` and `v(t) = Zt` for `t` from `0` to `2π`. It says `U` counts turns around the z axis and `Z` turns around the central circle. The test measured those turns for every one of the 441 pairs `U, Z = 0…20`, recovering the angle from the drawn coordinates rather than from the stored parameter. In all 441 cases the totals were exactly `U × 2π` and `Z × 2π`, and the curve returned to its start at `t = 2π`. So both claims hold. When `U` and `Z` have a common factor the path closes early and repeats: the continuous curve makes that many separate loops, and a [coprime](wiki:Coprime_integers) pair gives one loop. The sampled polygon only shows the repeats when the number of steps divides evenly too; the test checked this with `gcd(U, Z, discr−1)`.

## The applet's own numbers, and one loose phrase

The bytecode starts with `U = 5`, `Z = 4` and 120 points on the curve, lets the inspector choose `U` and `Z` from 0 to 20 and the point count from 2 to 300, and draws the torus on a 31 x 19 grid with `R = 2`, `r = 1`. It colours each curve vertex by a hue running from 0 to 255, which is why the line here is a rainbow. Its Reset restores the three numbers but leaves the four show boxes and the camera as they were; this page does the same.

The page describes the curves as lying "on the surface" of the torus. That is only approximately true: `computeKnot` temporarily inflates the tube radius to `1 + 0.2 × 1.01 = 1.202` before sampling, so every vertex sits 0.202 units outside the torus's `r = 1` surface. The test measured that offset at every vertex. A second tiny quirk is kept too: asking the original method for exactly one point makes it return without changing the old polygon; the sliders cannot reach that value, but the core reproduces it.

## A drawing of the same construction

The original was a JavaView tutorial sample adapted by Bogomolny. This page draws the same coordinates with SVG and needs no Java plug-in or JavaView code; the two view handles are a new convenience for looking at the surface from another side, and they never alter the curve. A [torus knot](wiki:Torus_knot) is the closed curve you get when the two winding numbers are coprime, which is why these pictures carry that name.

:::tip
Try `U = 5, Z = 5` and then `U = 5, Z = 4`: the first curve repeats itself five times, while the second travels around the torus once before closing.
:::
