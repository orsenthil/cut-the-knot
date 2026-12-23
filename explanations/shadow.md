---
game: "Four balls hang above a tiled floor, each with a shadow. There is nothing to win: this is a picture to explore."
howToPlay: Drag the slider, or focus it and use the arrow keys, to slide the shadows. The balls never move.
---

Four balls hang above a tiled floor and nothing moves except their shadows. Yet as the shadows slide, the balls seem to rise into the air. The trick is a depth cue your brain trusts without being asked.

## The floor gives away the depth

The two-tone tiles are drawn in [perspective](wiki:Perspective_(graphical)): every row has the same nine tiles, but each row is a fixed ratio `Q` shorter than the one in front. With `d` the width of a ball and `Q &asymp; 0.9029`, the row heights are

> `d&middot;Q<sup>5</sup>, d&middot;Q<sup>6</sup>, d&middot;Q<sup>7</sup>, &hellip; up to d&middot;Q<sup>13</sup>`

a [geometric progression](wiki:Geometric_progression) that piles up towards the [vanishing point](wiki:Vanishing_point) where the two slanted guide lines meet. That is why the far tiles look small.

## The ratio is an almost-root

The applet finds `Q` with [Newton's method](wiki:Newton's_method) on `f(t) = t<sup>8</sup> &minus; 10t + 9`. Starting at `t = &frac12;` it repeats `t &larr; t &minus; f(t)/f&prime;(t)` and stops as soon as the next step is smaller than `0.1` &mdash; *without taking that last step*. It stops after two steps at

> `Q = 0.9029088050314465, &nbsp; f(Q) &asymp; 0.4126.`

So `Q` does **not** solve `Q<sup>8</sup> &minus; 10Q + 9 = 0`: the exact root near 1 is `Q = 1`. Stopping early is precisely what leaves a ratio below 1 and makes the floor rows shrink. An early draft of this page claimed `Q` was a root; it is only a two-step approximation. The logic test now asserts the approximation itself.

## One slider, four gaps

Ball `i` is drawn at `base<sub>i</sub> = round(n<sub>9</sub> &minus; i&middot;d/3 &minus; d)`, but its shadow follows the slider:

> `shadow<sub>i</sub> = round(n<sub>9</sub> &minus; i&middot;d&middot;(1 &minus; Move/30)/3 &minus; d)`

so the gap between a ball and its shadow is roughly `gap<sub>i</sub> &asymp; i&middot;d&middot;Move/90 + 6 + d/2`: it grows with the slider and with the ball's height. At `Move = 0` the lift `(1 &minus; Move/30)` is 1 and `shadow<sub>i</sub> = base<sub>i</sub>`, so the page's "objects on the ground touch their shadows" is exactly true. At `Move = 30` the lift is 0 and all four shadows line up on one horizontal line. Past 30 the lift is negative: the higher balls' shadows keep sinking *below* that line and their gaps keep growing, while the lowest ball's shadow (`i = 0`) stays put. An early draft claimed they drift *above* the line; the logic test now checks the true direction.

The page also says objects in the air look higher as the gap grows. Quantitatively the four gaps are equal at `Move = 0`, grow with the slider, and are strictly ordered by height by `Move = 30`. A stronger reading &mdash; "strictly further at every single slider value" &mdash; is false: each ball and shadow base is rounded to a whole pixel separately, so neighbouring gaps can tie or briefly invert at very small slider values (the test asserts that this really happens).

## Why it fools you

Your brain reads the distance between an object and its shadow as a cue for height: a bigger gap means "higher up". That makes a neat [optical illusion](wiki:Optical_illusion) here, because the four balls are painted at four fixed heights and never move at all &mdash; only their shadows do. Drag the slider from 0 to 50 and the picture tells two different stories about the same unmoving balls.

:::tip
Try the three jumps in order: 0, then 30, then 50. At 0 every ball sits on its shadow; at 30 all shadows share one line and the balls look suspended; at 50 the higher shadows have sunk past that line. Then step just one notch from 0 and watch the gaps move a whole pixel at a time.
:::
