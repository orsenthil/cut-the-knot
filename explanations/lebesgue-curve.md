---
game: Watch a single line visit the middle of every small square in a grid.
howToPlay: Press Next order or click the picture to make the grid finer and watch the line grow. You can also move the cursor with the arrow keys.
---

Hilbert's and Peano's curves turn at every step, so one might guess that all space-filling curves are nowhere smooth. Lebesgue's curve is a surprise: although it fills the square, it is differentiable almost everywhere. The applet shows its polygonal stages; the surprising fact lives in the limiting curve.

## Four copies, top-down and left-right

At each stage the curve visits the centres of the subsquares in the order `top-down, left-right`: down the first column, then the next, and so on. The next stage shrinks that path into each quadrant and joins the four copies in the same order. The logic test reconstructs the applet's own strings and checks, for orders 1 to 7, that every centre of the `2ⁿ × 2ⁿ` grid is visited exactly once, by `4ⁿ` centres joined by `4ⁿ − 1` steps.

## Interlacing Cantor digits

Write a point of the [Cantor set](wiki:Cantor_set) as `c = 0.(2t₁)(2t₂)(2t₃)…` with binary digits `tⱼ`. Interlacing alternate digits gives `f(c) = (0.t₁t₃…, 0.t₂t₄…)`, a point of the unit square. The test checks the reverse direction on every dyadic grid up to `32 × 32`: any pair of binary coordinates can be interlaced back into a Cantor point, so the map is [onto](wiki:Surjective_function).

## Smooth almost everywhere

The removed middle thirds have total length `1 − (2/3)ᵏ`, tending to 1, so the Cantor set has [measure zero](wiki:Lebesgue_measure). Lebesgue extends `f` linearly across each removed interval `(a,b)` by `f(t) = (f(b)(t−a) + f(a)(b−t))/(b−a)`. On that interval the curve is a straight segment, hence differentiable; the test checks this interpolation on every removed interval down to level 4. Differentiability on a set of measure 1 is the page's claim, and it holds.

## What the applet's buttons do

Clicking the drawing runs `Reset()`: one click doubles the side of the grid, and after the eighth order it wraps back to the first (for the original 540-pixel applet). The applet's Lebesgue/Moore and Curve/Maze checkboxes have empty listeners and do not change the drawing; this port keeps them as labels only. The page's reference is H. Sagan, <cite>Space-Filling Curves</cite>, Springer-Verlag, 1994.

:::tip
Step through all eight orders: at the last one the display starts again, just as the applet does.
:::
