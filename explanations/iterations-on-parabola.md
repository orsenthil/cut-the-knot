---
game: "Watch a number go round and round through a simple rule: it bounces between a curve and a straight line."
howToPlay: Drag the dot on the bottom line, or click anywhere in the picture, to choose where to start. Press Play, Step or Reset.
---

The picture follows a number as it is fed into `f(x) = 1 − x²` again and again. The [parabola](wiki:Parabola) is the graph of f, the straight line is `y = x`, and the zigzag is the number's journey.

## The cobweb

To iterate f from x, start at `(x, x)` on the line, go up to the parabola at `(x, f(x))`, then across to `(f(x), f(x))` on the line, and repeat. The staircase is called a [cobweb plot](wiki:Cobweb_plot). Where the parabola crosses the line, `f(x) = x`: the number repeats for ever. The applet draws on a pixel grid and rounds every point to a whole pixel; the port keeps that rounding, so the picture is the applet's own. (The applet reads a `width` parameter that its page never passes; the port uses the 520 pixels of the applet tag.)

## Fixed points and a 2-cycle

Solving `x = 1 − x²` gives `x² + x − 1 = 0`, so the [fixed points](wiki:Fixed_point_(mathematics)) are `x = (−1 ± √5)/2 ≈ 0.618` and `−1.618`. Squaring the rule gives `f(f(x)) = 1 − (1 − x²)² = x²(2 − x²)`. Setting `f(f(x)) = x` factors as `x(x − 1)(x² + x − 1) = 0`: besides the two fixed points, 0 and 1 repeat too, as the 2-cycle `0 → 1 → 0 → 1 …`

## What the page claims

Each claim of the cut-the-knot page is checked by the logic test.

**Confirmed:** `f(f(x)) = x²(2 − x²)` (on 601 values), and for even n the system has the extra solutions that start at 0 and at 1.

**Corrected:** the page says "if `x ≠ 1 − x²` then also `x ≠ 1 − (1 − x²)²`". That is false: `x = 0` gives `0 ≠ 1` yet `f(f(0)) = 0`, and `x = 1` is the mirror case. The page itself lists 0 and 1 as extra solutions two paragraphs earlier.

**Corrected:** "wherever you start in the interval …, the iteration settles into the 2-loop 1, 0, 1, 0". It does for 1000 sampled starts, but not at `x = (√5 − 1)/2 ≈ 0.618`: that is a fixed point and it stays put (so do its preimages, such as −0.618).

**Corrected:** "if outside the interval, the iteration will certainly diverge to −∞". Just outside, yes; exactly at the two endpoints it is fixed, not divergent.

"Are there any other solutions? The answer is No": scanning `f<sup>n</sup>(x) = x` for n = 1…8 finds only those roots. The page's own proof of it is a sketch for one interval.

## Why the loop wins

Near a fixed point p, a small distance shrinks or grows by about `|f′(p)|` each step. Here `f′(x) = −2x`, so at 0.618 and −1.618 the multipliers have size 1.236 and 3.236: both fixed points push nearby numbers away. On the 2-cycle the product is `|f′(0)·f′(1)| = 0`, so the pair pulls numbers in. That is why almost everything inside the interval ends in the same little square.

:::tip
Park the dot near x = 0.618 and watch the orbit hesitate before it picks a side.
:::
