---
game: Move dots on a straight line to build a ridge of triangles with equal sides; there is nothing to win, but watch what happens to the top point.
howToPlay: Drag a dot, or focus it and press the arrow keys (Shift for bigger steps). Change the number of dots or the size slider, tick Hint or Statement to see the proof, and press New ridge for a fresh picture.
---

A ridge of little rhombi hides a surprising fact: when you squash all the triangles into one, its top point sits exactly above the middle of the two end points. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RhombiRhombi.shtml) still embeds the Java applet this port follows.

## Building the ridge

Put `N` points on a line. Over each gap an [isosceles triangle](wiki:Isosceles_triangle) rises with two equal legs of length `2R`; the applet starts with `R = width/(2(N+6))`. The apexes of one row become the base points of the next, so each round has one fewer apex. After `N-1` rounds a single peak remains. The logic test checked every row shape for every `N` from 3 to 10 and every size from 5 to 105: all legs really are the same length.

## Reflect and count

Now reflect the whole ridge in the base line. Its mirror image is made of the same equal-sided pieces. From the peak down to either end point runs a broken line of `N-1` equal legs, and the same is true for the reflected peak. So the four extreme points — top, bottom and the two ends — form a [rhombus](wiki:Rhombus). One diagonal is the base line, the other joins top and bottom, and by [reflection](wiki:Reflection_(mathematics)) that second diagonal is vertical. Half of this rhombus is the triangle the page talks about: the top point is equidistant from the two ends.

The test verified this on the applet's own circle-intersection method over 16,000-plus ridges: the largest difference between the two distances was under `3.5 × 10⁻¹³` board units, and the peak and its reflection always shared an x-coordinate and were equally far above and below the line.

## What the drawing really does

The original has no messages and no win or loss: its two checkboxes draw arrow marks and the reflected rhombi, and a size slider rescales the triangles. When two circles fail to meet, the applet adds 1 to `R` and recomputes the whole ridge; this port keeps that quirk, down to the case where two nearly identical centres collapse to one point. The number spinner puts the size slider back to 50 and makes new random points, as it does here. Two presentation changes: New ridge is an added button for that same reset; the dots are drawn a little larger than the applet's hit spots so they stay easy to press on a phone. Like the original, a ridge that grows past the frame is simply clipped. Nothing about the geometry changes.

:::tip
Tick Hint, drag the outermost dot far to one side, and watch the peak stay exactly over the middle of the two end dots.
:::
