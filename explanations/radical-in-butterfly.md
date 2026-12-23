---
game: Four points on a circle make a shape like a butterfly, and the middle point can end up exactly halfway between the two wing tips.
howToPlay: Drag a blue point around the circle, or focus it and use the arrow keys (Shift for bigger steps). Tick names, reflections and radical axes to see the proof, or press Reset to put the points back.
---

This is Ivan Guo's proof of the [Butterfly theorem](wiki:Butterfly_theorem), sent to the site by Giles Gardam. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RadicalInButterfly.shtml) still embeds the Java applet, so this port follows that page and its bytecode directly. The surprise is that reflecting one half of the figure in the crossing point explains where the two wing tips land.

## The statement on the page

Inside a circle, chords `AB` and `CD` pass through the midpoint `M` of a third chord `PQ`. Line `AD` meets `PQ` at `X`; line `BC` meets it at `Y`. The page asks us to show that `M` is also the midpoint of `XY`, so `MX = MY`.

> `M = AB ∩ CD = midpoint(PQ)`
> `X = AD ∩ PQ, &nbsp; Y = BC ∩ PQ`
> `MX = MY`

## Reflection and power of a point

Reflect `B`, `C` and the circle in `M`, giving `B'`, `C'` and a second circle `T'`. Because a reflection keeps distance from `M`, `B'M = BM` and `C'M = CM`. The [power of a point](wiki:Power_of_a_point) gives `AM × BM = CM × DM`; substituting gives `AM × B'M = C'M × DM`, the converse of which makes `A`, `B'`, `C'`, `D` a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). The logic test checks both products and the concyclic condition on 1,878 regular pictures: the largest product gap stayed below `1e-6`.

## The three radical axes

The circle `T`, its reflection `T'`, and the new circle through `A, B', C', D` share pairs of points: `P, Q` for the first pair, `A, D` for the second, and `B', C'` for the third. Those three pairs of points lie on the three [radical axes](wiki:Radical_axis), which meet in one point. That point is `X = AD ∩ PQ`, so `X` also lies on `B'C'`. Reflecting line `BC` gives line `B'C'`, so `X` is the reflection of `Y` and `M` is the midpoint of `XY`. On 96 pictures where `M` really bisects `PQ`, the test found the concurrence gap and the midpoint gap below `1e-6`.

## What the applet actually draws

Here is the correction the tests found. The page states that `PQ` is bisected by `M`, but the applet draws the *horizontal* chord through `M`. Its midpoint is the foot of the perpendicular from the circle's centre, so `M` bisects `PQ` only when `M` lies on the vertical diameter. The four fixed starting angles do not put it there: the starting picture has `M` about 11 board units off the chord's midpoint, the reflected circle misses `P` and `Q`, and `MX ≠ MY`. The test confirms this on most of 3,257 sampled pictures; drag the points until `M` reaches the vertical diameter and all the page's claims become true. Two smaller quirks stay faithful: the "radical axes" checkbox starts disabled until reflections are ticked but stays ticked if reflections are unticked, and if the horizontal line misses the circle the applet uses fake ends at the canvas edges instead of a chord.

:::tip
Try this: move the four points until the yellow dot M sits on the vertical line through the circle's middle. Check the status line, then tick reflections and radical axes and watch the dashed circles and the third axis meet at X.
:::
