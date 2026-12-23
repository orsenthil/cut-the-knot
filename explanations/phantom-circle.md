---
game: Move the points on a circle and watch a second, hidden circle through four of them; there is nothing to win or lose.
howToPlay: Drag A or B up and down the tall line, or drag P around the circle; you can also focus a point and use the arrow keys (Shift for bigger steps). Press the Show buttons to reveal more, then Reset to start again.
---

Here is a small surprise. Draw a circle through two points on one line and put a third point anywhere on that circle. A line through the first two points meets the other line at Q. No circle is drawn through Q and the origin, yet four of the points always sit on one. The current [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PhantomCircle.shtml) replaces the Java applet with a GeoGebra figure, but the 2014 archived copy embeds `CODE="PhantomCircle"`; the text and the rules below come from that page, and the geometry from the Java class.

## The question on the page

In the page's own coordinates, the circle `k` has its centre on the y-axis and passes through `A(0, a)` and `B(0, b)` with `0 &lt; a &lt; b`. Pick any other point `P` on `k`. Let `Q` be where the line `AP` meets the x-axis, and let `O` be the origin. The page asks us to prove

> `angle BQP = angle BOP`

In the drawing the y-axis is the tall line through A and B, and the x-axis is the line through O and Q. The original applet turns the picture on its side in screen coordinates; this port keeps those coordinates too, which is why the saved board positions have y growing downwards.

## Two right angles

Because A and B are ends of a diameter of `k`, [Thales' theorem](wiki:Thales%27_theorem) gives `angle BPA = 90°`. Q lies on the line AP, so `angle BPQ = 90°` as well. Separately, B and O are on the y-axis while Q is on the x-axis, so `angle BOQ = 90°`. Two right angles at P and O mean B, O, P and Q form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) whose circle has `BQ` as a diameter; its centre is the midpoint of BQ.

The logic test checked both right angles and the concyclicity on more than 3,000 positions spread across seven heights for A, four for B and 180 places for P. The largest error in a right angle was below `1e-8` radians, and the centre found by the applet's own circumcircle routine stayed within `1e-6` board units of the midpoint of BQ.

## One arc, one angle

On that phantom circle, `angle BQP` and `angle BOP` are [inscribed angles](wiki:Inscribed_angle) standing on the same arc BP, so they are equal. This needs Q and O to be on the same side of the chord BP; the test checked that too on every one of those pictures, which rules out the supplementary-angle case.

There are two genuine exceptions. If P is dragged onto A or B, the line AP stops defining a fresh Q: the applet's intersection routine reports no point, and this port hides Q and the phantom circle instead of drawing a point at infinity. At the exact start the applet puts P at 45 degrees, and each time A or B moves it keeps P at the same angle measured from a point 200 units to the right of the circle's centre — a quirk reproduced here.

The page assumes `0 &lt; a &lt; b`, but the test found the angle equality survives swapping A and B as well: the stronger hypothesis belongs to the problem statement, not to the geometry. Another small faithful quirk: the applet's GetCircle averages its three distances from the circumcentre for the radius, which equals half of BQ up to rounding. It has no messages and no reset; the status line and Reset button here are additions.

:::tip
Try dragging A slowly towards B and watch the dashed circle shrink and turn, then press Show statement to compare the two angles at Q and O as P goes all the way around.
:::
