---
game: Move the three corners of a triangle on a grid until one of its corners is a square corner (a right angle).
howToPlay: Drag a corner to a new grid point, or pick one with 1, 2 or 3 and use the arrow keys. A green square shows a right angle.
---

On a grid every corner has whole-number coordinates, so every side is a whole-number step right and up. That makes right angles easy to test and turns each one into a neat statement about angles whose tangents are fractions.

## Finding right angles

Corner `C` is right when `|AC|&sup2; + |BC|&sup2; = |AB|&sup2;` (the [Pythagorean theorem](wiki:Pythagorean_theorem)), and with whole-number coordinates the test is exact. The easy family is the isosceles one: pick a point C and a step `(u, v)`, go from C to `A = C + (u, v)` and to `B = C + (v, &minus;u)`. That is always a right isosceles triangle. Stretch one leg to a whole number `k` times its length and the angle stays right; the stretched leg then passes through `k&middot;gcd(u, v) &minus; 1` other grid points (the logic test counted them).

## Angles that are arctangents

The tangent of the angle between two grid steps is a fraction, so each angle is an [arctangent](wiki:Inverse_trigonometric_functions). A right angle split in two gives `arctan(a) + arctan(1/a) = 90&deg;`, for example `arctan(2/5) + arctan(5/2) = 90&deg;`. Splitting the 45&deg; angle of a right isosceles triangle gives `arctan(2/5) + arctan(3/7) = arctan(1)` and `arctan(1/2) + arctan(1/3) = arctan(1)`. Stretching a leg gives `arctan(1/3) + arctan(1/7) = arctan(1/2)`, `arctan(2) + arctan(2/9) = arctan(4)`, `arctan(3) + arctan(1/13) = arctan(4)`, `arctan(1/4) + arctan(1/13) = arctan(1/3)` and `arctan(1/4) + arctan(5/14) = arctan(2/3)`. The logic test confirmed every one of these.

## One formula for many

R. Vakil's formula, for whole numbers `a &gt; b &gt; 0`: `arctan(1/(a&minus;b)) = arctan(1/a) + arctan(b/(a&sup2; &minus; ab + 1))`. We checked it for every such pair up to 80 and, exactly in whole numbers, that the tangent of the right side is `1/(a&minus;b)`. Since `cot x = tan(90&deg; &minus; x)`, each identity can be written with cotangents too.

## Two small corrections

The page says `arctan(a) + arctan(1/a) = 90&deg;` &ldquo;for any a&rdquo;. That is true for every positive `a`; for negative `a` the sum is &minus;90&deg;, and `a = 0` has no `1/a`. And with two corners on the same point the original applet still draws a right-angle mark; here there is no triangle, so no mark.

:::tip
Try it: put C at (1, 2), A at (3, 7) and B at (6, 0). The right angle is at C, and A is 45&deg;. Now read the tangents at A for another triangle and turn them into an identity.
:::
