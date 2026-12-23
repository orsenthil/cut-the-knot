---
game: Move the two hinge points and watch a Greek cross spread into a pattern that could cover a whole floor; there is nothing to win or lose.
howToPlay: Drag a round point, or focus it and press the arrow keys (Shift for bigger steps). Slide the bars to turn the hinge or add more rows of crosses, then try the colour buttons or Reset.
---

One small cross can be hinged to a copy of itself so that sliding a bar moves the whole floor of shapes at once. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RealCrossTessellation.shtml) still embeds the Java applet this port follows; its short text has no formula or minimum to check, and it credits John Sharp only with finding the video the idea came from. Everything below is measured from the bytecode and verified in the logic test.

## Building one cross

Start with the two hinge points `A` and `B`. Take a step of length `|AB| &middot; cos(atan(1/3)) / 3` from `A`, tilted by `atan(1/3)` from the segment `AB`. Then repeatedly turn the next step by a quarter turn, alternating left and right. After twelve equal steps you are back at the start: the outline is a [tessellation](wiki:Tessellation) tile shaped like a Greek cross. Since `cos(atan(1/3)) = 3/sqrt(10)`, the step is exactly `|AB| / sqrt(10)`; with the page's opening points it comes to `50/3`. The test checks all twelve edges in 600 random positions: they are always equal and always perpendicular in turn, three in each of the four directions.

## The hinge is a square that opens

The applet puts `C` at the image of `A` under a [rotation](wiki:Rotation_(mathematics)) about `B` through the bar's angle plus 90 degrees, and `D = C + A - B`. So `A B C D` is always a [parallelogram](wiki:Parallelogram), a square when the bar reads 0. The two crosses sit on the equal sides `AB` and `BC`, so they always stay the same size while the hinge opens. The test checks all 181 bar settings: the angle between the sides changes by exactly the bar's angle, and the second cross stays congruent to the first.

## Layers of translated copies

Two steps between corresponding corners of the first two crosses, `d1 = X[9] - Y[3]` and `d2 = Y[9] - X[3]`, plus `d3 = X[0] - layer0[1][0]`, are the tiling's [translation](wiki:Translation_(geometry)) steps. Each new layer copies the previous two rings and grows by two crosses: the counts run 5, 7, 9, 11, ... up to 23 rings. A second transcription built with complex-number edges agrees with the core on every visible cross in more than 2,000 positions, including the whole bar sweep and every layer count.

## Claims and quirks

The page says two draggable points set the crosses' size and orientation: scaling `AB` by a factor scales the cross by that factor, and turning `AB` turns the cross by the same angle, as the test confirms. The applet has several leftovers worth naming. Its `getAppletInfo` still says "Pythagorean Theorem, Proof #36" from a sibling applet, contradicting the page's title; the port follows the page. It computes a midpoint inside `Cross.Form` but never uses it. Its spinner reaches 25 although only 23 layers were built, so settings 24 and 25 would throw; here they simply draw the last full ring. And the original hides its drag handles whenever the bar leaves zero; this port keeps them visible so the hinge stays usable. The one-colour and rainbow fills are a modern palette for the applet's cyan and translucent primary colours, not a change to the geometry.

:::tip
Try dragging B close to A, then open the hinge: the crosses shrink together, and turning B around A steers all of them at once.
:::
