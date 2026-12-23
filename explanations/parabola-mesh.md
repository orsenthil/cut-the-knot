---
game: Straight lines are drawn between two moving arms and a smooth curved path appears in the gaps; there is nothing to win or lose.
howToPlay: Drag the three dots, or focus one and use the arrow keys (Shift for bigger steps). Change the line count with the box or buttons, add or take away points, and try the colour switches.
---

A stack of straight lines can draw a smooth curve. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParabolaMesh.shtml) still embeds the Java applet this port follows. It puts numbered dots on two rays from a centre S and joins dots with the same number; the lines leave a curve behind them, like string wrapped round a template.

## How the mesh is numbered

Choose a number `n` from 2 to 100. The applet splits each ray into `n` equal steps. Line number `k` (starting at 1) joins the `k`-th dot from S on ray `SA` to the `k`-th dot from B on ray `SB`. So the first line starts near S and ends at B, while the last starts at A and ends near S. Adding a point makes a new neighbouring pair, and each pair gets its own whole mesh of lines. The logic test re-transcribed the applet's `Math.round` endpoints and matched them for every `n` and thousands of point positions.

## Why a curve appears

Measure a point by two fractions: `u = SP/SA` along the first ray and `v = SQ/SB` along the second. Measuring this way is an [affine change of coordinates](wiki:Affine_transformation), which sends parabolas to parabolas. Line `k` joins `u = k/n` to `v = (n+1-k)/n`, so it satisfies

> `u / (k/n) + v / ((n+1-k)/n) = 1`

The two intercepts always add to `c = (n+1)/n`. Writing `t = k/(n+1)`, every line is a [tangent](wiki:Tangent) to the same [parabola](wiki:Parabola) at `u = c·t², v = c·(1-t)²`, i.e. to `√u + √v = √c`. That is [Apollonius'](wiki:Apollonius_of_Perga) construction of an [envelope](wiki:Envelope_(mathematics)). The test checked both the point of contact and the matching slope on more than 2,500 random figures at every scale, with a residual below `1e-9`.

## The touch point, corrected

The page says the emerging parabola touches the two segments at A and B. That is the limit, not what the finite drawing gives. The envelope above touches the rays at `c·A` and `c·B`, a fraction `1/n` beyond them: `c = 1.5` at `n = 2`, `1.2` at `n = 5`, and `1.01` at `n = 100`. What does pass exactly through B and A are the first and last drawn lines; the crossings of neighbouring lines approach A and B as `n` grows. A construction with intercept sum exactly 1 would use `n-1` lines joining `k/n` to `(n-k)/n`. The test asserts the honest finite-`n` statement and the limit separately.

Two small deviations from the applet: its two checkboxes have no captions, so they are named here — the first makes every second line green, the second swaps blue and red between neighbouring meshes (the applet's own second colour argument is unused). The applet lets a point be dragged off the canvas and has no reset button; here points stay in view and Reset restores the opening spots while keeping your choices.

:::tip
Try `n = 2`, press Add point and drag the new dot: every neighbouring pair now draws its own [conic](wiki:Conic_section), and the two envelopes meet at the shared point.
:::
