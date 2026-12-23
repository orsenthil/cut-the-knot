---
game: Draw a path that starts at the red dot, touches the small circle and ends back at the red dot to make a polygon; there is nothing to win or lose.
howToPlay: Drag the coloured dots, or focus one and use the arrow keys (Shift for bigger steps). Try the shape buttons, resize the small circle, and press Reset to start again.
---

The surprise here is that one closed chain is never alone. Once the two circles allow a polygon that fits between them, moving the red point gives polygon after polygon, forever. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PonceletChain.shtml) still embeds this applet (twice, at 600 by 460) and its explanation text is unchanged; browsers no longer run its Java VM, so this port follows the archived bytecode instead of a screenshot.

## The chain the applet draws

Start at the red point on the big [circle](wiki:Circle). From there the applet draws one of the two [tangents](wiki:Tangent) to the small circle, rides that line out to the big circle, and repeats. In bytecode terms, if the small circle has centre `O` and radius `r` and the current point is `P`, the tangent length is `&radic;(|OP|&sup2; &minus; r&sup2;)`. The two tangent points are where the small circle meets a second circle centred at `P` with that length; `FindOrientation` picks one of them. The line is then met with the big circle, and the crossing more than one pixel past the tangent point wins.

Three faithful quirks matter when you watch the picture. The applet treats a line intersection with determinant under one pixel as parallel, opens its "eyes" when a crossing comes within three pixels of the first segment's end, and gives up after 51 segments. It also sets the eyes-open flag before deciding whether the segments really cross, so a closing chain keeps tracing the same polygon to the 51-segment cap. The `insideSegment` test accepts a crossing near the *start* of an ordered segment, not near its middle, which is why a star crossing does not count.

## Why one polygon brings infinitely many

This is [Poncelet's porism](wiki:Poncelet%27s_porism): if one [polygon](wiki:Polygon) is inscribed in one circle and circumscribed round the other, there are infinitely many. The logic test checked the exact case the applet can make: concentric circles with `r/R = cos(&pi;/n)` give a regular `n`-gon. For every `n` from 3 to 12 and 48 positions of the red point (480 starts), the chain closed, returned to its start after exactly `n` vertices, every vertex lay on the big circle, and every side was at distance `r` from the small centre. The larger `n`, the nearer the radii must be &mdash; just as the page says.

It also tested 27 other circle pairs at 36 starting points each: for all of them the eyes were either open for every start or shut for every start. That is what "either no solutions or infinitely many" means here. The page adds that this holds for any two [conics](wiki:Conic_section), and that [Steiner's chain](wiki:Steiner_chain) is the same porism; this applet only draws circles, so those two claims are reported here but not tested by its logic.

## What the pixel test can and cannot see

The page says the polygon "will not break" when you drag the red point, and the test confirms it: every drawn vertex stayed on the big circle and every drawn side stayed tangent. One limit is worth naming. The applet closes the eyes with a three-pixel tolerance rather than exact arithmetic, so a pair very near a resonance (for example an inner radius of 93% with its centre 5 pixels off) can open for some red points and not others. The mathematics is still an all-or-nothing porism; it is the screen test that has exceptions. This port keeps the applet's test so what you see matches the original, and says plainly where it differs from the theorem.

:::tip
Try Triangle, then drag the red point all the way round: the three corners move but never leave the big circle. Now slide "Small circle size" past the triangle's 50% and watch the eyes shut.
:::
