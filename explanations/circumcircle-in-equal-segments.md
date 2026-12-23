---
game: "This is a picture, not a game: two points sliding along opposite sides keep one circle passing through the same hidden point."
howToPlay: "Drag the corners A, B, C and D, or slide E along BC and F along AD. Raise “#circles” to keep the circles you have drawn."
---

Drag a corner or slide E and F and the drawn circle changes shape, yet it never leaves one particular point. That point is given away by the two dashed “hint” circles — and the sliding points only have to keep one simple promise for the trick to work.

## The same fraction, twice

Take any [quadrilateral](wiki:Quadrilateral) ABCD and let P be where its diagonals meet. Put a point E on the side BC and a point F on the opposite side AD, and join them. The line EF crosses the diagonal BD at Q and the diagonal AC at R. The picture draws the [circumcircle](wiki:Circumcircle) of triangle PQR. E and F are tied together in one way only: they sit at the same fraction of their sides, `BE/BC = DF/DA = t`. The lengths BE and DF themselves need not be equal — equal lengths do not work. Only the matching fractions matter.

## One point the circle cannot leave

Draw also the circles through P, B, C and through P, A, D. Besides P they meet in one more point, O: the red dot, where the two dashed circles cross again. The claim of the picture is that the circle through P, Q and R always passes through O as well. Move the corners, move E and F, stretch the quadrilateral — with the fractions matched, O stays on the circle. Raise the number of retained circles and you can watch a whole family of circles, all through P and O, pivot as you drag.

## Why the fraction is what matters

Put P at the origin and use the two diagonals as axes (they need not be perpendicular). Write a point as `x` along PA and `y` along PB, so A = (1, 0) and B = (0, 1). Let `λ = PC/PA` and `μ = PD/PB`, so C = (−λ, 0) and D = (0, −μ). Then E = (−tλ, 1−t) and F = (t, −μ(1−t)), and the line EF meets the axes at

> `Q = (0, (1−t)(1−λμ)/(1+λ))` &nbsp;and&nbsp; `R = (t(1−λμ)/(1+μ), 0)`.

In these coordinates a circle through the origin has an equation of the shape `S(x, y) + ux + vy = 0`, where `S` is the squared distance from P. Subtracting the equations of the two hint circles gives the line PO, and a short calculation shows O satisfies the PQR circle’s equation too: both sides of the check reduce to the same quantity, `(1−λμ)/(1+μ)`. The matching fraction `t` is used exactly once, to make that happen.

## When it breaks

The picture needs its points in general position. If the fractions of E and F are allowed to differ, O slips off the circle at once. If `λμ = 1` — that is, `PA·PB = PC·PD` — then Q and R both collapse onto P and there is no circle to draw; this happens for every parallelogram. O is also not a meeting point of all four small circles of the diagonals: it lies on the circles PBC and PAD, and on PQR, but in general not on PAB.

:::tip
Turn the hint off, raise “#circles”, and drag a corner: every retained circle shares P and one other point. Can you guess that point before switching the hint back on?
:::
