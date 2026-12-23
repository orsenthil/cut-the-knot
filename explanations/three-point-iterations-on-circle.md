---
game: Start at point X on the circle and draw chords through P, then Q, then R, repeating to see if the points settle down to one spot. There is nothing to win or lose.
howToPlay: Press the iteration buttons to step forward, and drag P, Q, R anywhere (inside or outside the circle) or drag X along the circle. Focus any handle to move it with the arrow keys.
---

Prof. W. McWorter asked: given a circle `c` and three points `P, Q, R` inside it, define `f(X) = X<sub>R</sub>` by extending `XP` to `X<sub>P</sub>`, then `X<sub>P</sub>Q` to `X<sub>Q</sub>`, then `X<sub>Q</sub>R` to `X<sub>R</sub>`. Do the iterates `f<sup>n</sup>(X)` always converge to a fixed point `X'` with `f(X') = X'`? The answer is **no — it depends on the triangle PQR**.

## Each chord step is a Möbius involution

For any fixed point `A` not on the unit circle `c`, sending `X &isin; c` to the second intersection `X<sub>A</sub>` of line `XA` with `c` is an [involution](wiki:Involution_(mathematics)) (`&sigma;<sub>A</sub>(&sigma;<sub>A</sub>(X)) = X`). Parameterizing the unit circle by [stereographic projection](wiki:Stereographic_projection) `t = tan(&theta;/2)`, each step is a [Möbius transformation](wiki:M%C3%B6bius_transformation) with `2 &times; 2` matrix:

> `M<sub>A</sub> = [[a<sub>y</sub>, a<sub>x</sub> &minus; 1], [a<sub>x</sub> + 1, &minus;a<sub>y</sub>]]`, &nbsp; `tr(M<sub>A</sub>) = 0`, &nbsp; `det(M<sub>A</sub>) = 1 &minus; |a|&sup2;`

When `A` is inside the circle (`|a| &lt; 1`), `det(M<sub>A</sub>) &gt; 0` and `&sigma;<sub>A</sub>` preserves the cyclic order of points on `c` (in the Beltrami–Klein model of hyperbolic geometry, it is a 180&deg; half-turn around `A`). When `A` is outside the circle (`|a| &gt; 1`), `det(M<sub>A</sub>) &lt; 0` and `&sigma;<sub>A</sub>` reverses orientation, fixing the two tangent points from `A` to `c`.

## The exact convergence test

Composing three steps gives `M = M<sub>R</sub>M<sub>Q</sub>M<sub>P</sub>`. Remarkably, its trace and determinant depend only on the signed area of triangle `PQR` and the distances of `P, Q, R` from the circle's center `O` (radius `R<sub>c</sub>`):

> `tr(M) = 4 &middot; Area<sub>signed</sub>(&Delta;PQR) / R<sub>c</sub>&sup2;` &nbsp; and &nbsp; `det(M) = (1 &minus; OP&sup2;/R<sub>c</sub>&sup2;)(1 &minus; OQ&sup2;/R<sub>c</sub>&sup2;)(1 &minus; OR&sup2;/R<sub>c</sub>&sup2;)`

Fixed points of `f` are real eigenvectors of `M`, which exist exactly when the discriminant `&Delta; = tr(M)&sup2; &minus; 4 det(M) &ge; 0`:

- **Elliptic (`&Delta; &lt; 0`):** no fixed point on `c`. The iterates never converge; they rotate around the circle forever. This happens whenever `P, Q, R` form a small or thin triangle inside `c` — including the applet's own opening positions! When `P, Q, R` are collinear inside `c`, `tr(M) = 0` and every point returns after 2 cycles (6 steps).
- **Hyperbolic (`&Delta; &gt; 0`, `tr(M) &ne; 0`):** two fixed points on `c`, one attracting and one repelling. Every starting point except the repelling fixed point converges to the attracting fixed point. For an equilateral triangle inside `c`, this happens as soon as its vertices are farther than `R<sub>c</sub>/2` from the center.
- **Parabolic (`&Delta; = 0`, `det(M) &gt; 0`):** one fixed point on `c` (for example, an equilateral triangle at exact radius `R<sub>c</sub>/2`), and all orbits converge to it more slowly.

## Exterior pivots and Castillon's problem

As the original page notes, the iteration stays meaningful when some or all of `P, Q, R` move outside the circle. If **1 or 3** pivots lie outside `c`, then `det(M) &lt; 0`, so `&Delta; &gt; 0` automatically: unless `P, Q, R` are collinear (which gives a 6-step cycle `f&sup2; = id`), `f<sup>n</sup>(X)` always converges! If **2** pivots lie outside `c`, `det(M) &gt; 0` again, so both elliptic and hyperbolic regimes occur.

Geometrically, a fixed point `f(X') = X'` produces an inscribed triangle `X'X'<sub>P</sub>X'<sub>Q</sub>` whose sides pass through `P, Q, R` — a solution to [Castillon's problem](wiki:Castillon%27s_problem) (1776). Switching to *3 last points* or *6 last points* lets you watch that inscribed triangle snap into place whenever `f` converges.

:::tip
Press **100 iterations** on the starting layout to see it keep circling without settling. Then drag P, Q, and R outward toward the rim (or drag one pivot outside the circle), switch to **3 last points**, and watch the dashed chords lock onto a fixed inscribed triangle.
:::
