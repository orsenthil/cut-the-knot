---
whatItShows: A rectangle holding two big semicircles and three small circles.
howToPlay: Drag a corner of the rectangle, or focus a corner dot and use the arrow keys. Make all three small circles the same size.
---

The rectangle is always centred. Write `a` for its half-width and `b` for its half-height, so its sides are `2a` and `2b`. Two big [semicircles](wiki:Semicircle) of radius `a` stand on the top and bottom edges, and three small circles sit on the middle line: one at each side, one in the centre. Drag a corner and the whole picture is rebuilt from `a` and `b` alone.

## Why the side circles have radius b&sup2;/4a

A side circle touches its side of the rectangle and both big arcs. Take the left circle, of radius `r`. Its centre is `r` from the left side, so it is `a &minus; r` from the middle line. The centre of a big semicircle is the midpoint of an edge, `b` above or below the middle. The distance between the two centres is `a + r`, because the circles touch and that is the sum of their radii. The [Pythagorean theorem](wiki:Pythagorean_theorem) gives

> `b&sup2; + (a &minus; r)&sup2; = (a + r)&sup2;`

Expanding, `b&sup2; = 4ar`, so `r = b&sup2;/4a`.

## Why the middle circle has radius |a &minus; b|

The middle circle shares the rectangle's centre, at distance `b` from each big semicircle's centre. When `b &lt; a` it lies inside both big circles and touches them from within, so its radius is `a &minus; b`. When `b &gt; a` it touches them from outside, so its radius is `b &minus; a`. Either way it is `|a &minus; b|`.

## When all three circles match

Set the two radii equal:

> `b&sup2;/4a = |a &minus; b|`

If `b &lt; a`, this is the [quadratic equation](wiki:Quadratic_equation) `b&sup2; + 4ab &minus; 4a&sup2; = 0`. Its positive solution is `b/a = 2(&radic;2 &minus; 1) &asymp; 0.828`, so the sides are in ratio

> `a/b = (&radic;2 + 1)/2 &asymp; 1.207`

a rectangle that only just fails to be a square. If `b &gt; a`, the equation becomes `(b &minus; 2a)&sup2; = 0`, so `b = 2a`; there `r = a` and all three circles are one and the same circle. That is a degenerate answer, not a picture of three circles, so the ratio above is the only one with three distinct circles. At it `r = a &minus; b`, so the right triangle has two equal legs, `b` and `a &minus; r`: it is isosceles, and the region that looks like a square is a square.

:::tip
Drag a corner slowly and watch the middle circle: it grows as the rectangle approaches a square and shrinks as the rectangle gets wider, while the side circles do the opposite. All three can only match at one shape (and at the degenerate one).
:::
