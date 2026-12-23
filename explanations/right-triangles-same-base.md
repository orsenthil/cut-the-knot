---
game: Bring the two marks F and F&prime; on the bottom line together, and see where the two new lines cross.
howToPlay: Drag the four round points around the circle, or pick one and use the arrow keys. The button &ldquo;Bring F&prime; to F&rdquo; moves point V for you.
---

Two pairs of points on a semicircle, {C, D} and {U, V}, each pick out a spot on the diameter AB. When they pick the same spot F, the lines DU and CV cross exactly above or below it. A handle dragged under AB simply stands for its mirror image on the upper half.

## Right triangles and a mirror

By [Thales&rsquo; theorem](wiki:Thales%27s_theorem) the triangles ACB and ADB have right angles at C and D. So in the triangle made by lines AC, BD and AB, the lines BC and AD are two [altitudes](wiki:Altitude_(triangle)), and the third one passes through E, where they cross. Its foot F has a mirror property: the segments FC and FD make equal angles with AB. A ray of light from C that bounced off AB at F would arrive at D. Greg Markowsky therefore calls C and D a pair of reflection about F.

## One number fixes F

Measure the angle of each point at the centre of the circle, starting from B, and let `t = tan(angle / 2)`. With the centre at 0 and the radius 1, the foot sits at

> `F = (1 - t<sub>C</sub> t<sub>D</sub>) / (1 + t<sub>C</sub> t<sub>D</sub>)`

So the two feet agree exactly when `t<sub>C</sub> t<sub>D</sub> = t<sub>U</sub> t<sub>V</sub>`. Given C, D and U (with U away from A and B), there is just one place for V on the upper half, and the button works it out this way. The order inside a pair does not matter.

## Pascal&rsquo;s hexagon

A, D, U, B, C, V are six points on one circle. [Pascal&rsquo;s theorem](wiki:Pascal%27s_theorem) says that the three crossings of opposite sides of the hexagon ADUBCV lie on one straight line. Those are E (AD with BC), X (DU with CV) and E&prime; (UB with VA). This holds wherever the points are. When F and F&prime; agree, E and E&prime; are both on the upright line through F, so the line is that one and X is on it too. In other words, two triangles ABS and ABT whose third altitudes reach AB at the same F have DU and CV meeting on that common altitude.

## What the statement leaves out

The cut-the-knot page says DU and CV meet on the upright line, for any two pairs about F. One case must be left out: {U, V} being the same two points as {C, D}. If U is C and V is D, then E and E&prime; are one point, which does not fix Pascal&rsquo;s line, and DU and CV are the same line. If U is D and V is C, then DU joins a point to itself and is no line at all. Either way there is no single crossing. In every other matched picture the program tested, they meet on the upright line, and so do DV and CU. The crossing may lie far outside the circle, because the claim is about whole lines, not just the pieces inside it.

The drawing counts F and F&prime; as one point when they are less than half a unit apart, as the original applet did with half a pixel. Usually X is then very close to the line, but if E and E&prime; are also almost the same point, a tiny error in F can swing Pascal&rsquo;s line round, and X can sit well off the upright. The line under the picture tells you when that happens. The button and the V it picks are additions to the original, which only let you drag.

:::tip
Put U very close to C and bring the feet together, so that V lands close to D. Then nudge U with the arrow keys and watch how touchy X becomes.
:::
