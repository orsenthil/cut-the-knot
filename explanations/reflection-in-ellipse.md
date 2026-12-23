---
game: "This is a picture, not a contest: reshape an ellipse and watch a ray from one focus bounce off its edge toward the other focus, with nothing to win or lose."
howToPlay: Drag the four corner dots to change the ellipse, or drag the dot T around it. Focus a dot and use the arrow keys (Shift for bigger steps), tick the boxes to show more, and press Reset to start again.
---

The surprising part is that a curved mirror made from an [ellipse](wiki:Ellipse) sends every ray from one [focus](wiki:Focus_(geometry)) straight to the other: the two paths meet the tangent in equal angles. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ReflectionInEllipse.shtml) now shows a GeoGebra picture instead of the Java applet; this port follows the Java version recorded in the [Wayback Machine](https://web.archive.org/web/2017id_/https://www.cut-the-knot.org/Curriculum/Geometry/ReflectionInEllipse.shtml), which embedded the applet twice, once with and once without the `Show=1` parameter.

## A constant sum of distances

For the two foci F<sub>1</sub>, F<sub>2</sub>, define `f(M) = |F1M| + |F2M|`. The ellipse is the level curve `f(M) = C`, where `C = 2a` and `a` is the long semiaxis; the foci sit `c = √(a² − b²)` from the centre along the long axis. The logic test checked 432 positions on six ellipse shapes: `|F1T| + |F2T| = 2a` held to 5&times;10<sup>−12</sup>, and the article's claim that `C/2` is the major semiaxis was exact. The applet computes the foci with exactly that square root and puts them on the x-axis when `|A| &gt; |B|`, otherwise on the y-axis.

## Equal angles at the tangent

The page says the focal radii of a point T form equal angles with the [tangent](wiki:Tangent) at T. Across the same 432 positions the two acute angles agreed to 1.4&times;10<sup>−14</sup>. It also says the tangent meets the ellipse only at T and every other point of the tangent has a larger focal sum; on a grid of points out to 300 units along the tangent, the smallest excess was positive. The article explains this with a shortest-path argument (its Heron theorem): a minimum of the sum along a line gives the equal-angle condition, and the applet's tangent is built by scaling T onto a 1000-unit circle within a 1-unit tolerance.

## Reflections land on two circles

Let P<sub>2</sub> be the foot of the perpendicular from F<sub>2</sub> to the tangent and R<sub>2</sub> the [reflection](wiki:Reflection_(mathematics)) of F<sub>2</sub> in that tangent. Then P<sub>2</sub> is the midpoint of F<sub>2</sub>R<sub>2</sub>: verified to 10<sup>−9</sup> at 432 positions. The page also claims `|F1R2| = |F1T| + |TR2| = |F1T| + |F2T| = C`; all three sums agreed to 5&times;10<sup>−12</sup>. So R<sub>2</sub> lies on a [circle](wiki:Circle) centred at F<sub>1</sub> with radius C. The pedal points P<sub>2</sub> lie on the circle centred at the ellipse's centre with radius C/2, the major circle, which the test confirmed to 5&times;10<sup>−12</sup>. That circle also encloses the ellipse, touching it at the ends of the long axis: it really is the smallest circle that does so.

## Confocal level curves

The applet's Level curves box draws twelve rounded rectangles for ellipses with long semiaxis `a + 6k`, `k = −2, −1, 1, …, 10`, sharing the foci: a confocal family. The test compared all twelve rectangles at every one of the 432 positions and found they matched the bytecode exactly; on 4,104 sampled points the focal sum equalled twice each curve's long semiaxis, and the sums grew as the curves expanded, as the page says. The claim that the equal-angle property is common to all conic sections was not tested here — only ellipses were in scope. Faithful quirks: the corner dots move the rectangle that defines the ellipse (there is no separate size slider), T starts at the angle −3π/4, the level rectangles are rounded to whole pixels, and the original has no Reset button; this one restores the opening picture while keeping your box choices.

:::tip
Tick Show angles and drag T right around the ellipse: the two coloured arcs stay equal even though they change size, and the reflected focus traces its circle about the other focus.
:::
