---
game: "This is a picture, not a game: at one third of each corner, the three lines inside make a perfect equilateral triangle."
howToPlay: Drag a corner dot, or focus it and use the arrow keys. Change the two numbers to try other slices, and tick the boxes to show circles, centre lines and extra triangles.
---

Near each corner of a triangle, two lines are drawn a little way in from its two sides. Where neighbouring lines cross, a small triangle appears. It seems unremarkable — until the lines are cut at exactly one third of every corner.

## Building the inner triangle

Write the fraction as `top/bottom`. At corner A, two rays leave A, each turned by `f &times; A` away from one of the sides meeting there; the same happens at B and C. The two rays next to side AB meet at one point, and similarly for the other sides. Those three points form the inner triangle. [Morley's trisector theorem](wiki:Morley%27s_trisector_theorem) says that at `f = 1/3` this inner triangle is [equilateral](wiki:Equilateral_triangle). The logic test confirms it in 400 varied triangles: the three side lengths agree to better than one billionth of a board unit.

## What is proved, and what is only a hunch

The old page makes three claims. Two are cautious: joining the incentres of opposite triangles “appears” to give concurrent lines, and the same “seems” true of the circumcentres. The third is a theorem of Nikos Dergiades, corrected by Samuele Mongodi: for `f = 1/3`, the lines joining the six circumcentres of the surrounding triangles meet at the centre of Morley's triangle. Our test finds that exact meeting at one third (gap below a billionth), while at `f = 1/4` it fails in more than a quarter of the triangles tried, with gaps up to about 0.4 board units. The incentre lines at one third are very close but not exactly concurrent, so “appears” is the right word. The page also says `0 &lt; r &lt; 1`; the applet's counters actually range from `1/100` to `100/3`, and the port keeps that wider range. At `f = 1/2` the three inner points collapse together and no surrounding circles can be drawn.

## Why the six circumcentres meet

Put `A = 3x`, `B = 3y`, `C = 3z`. Let Q<sub>A</sub> be the centre of the [circumcircle](wiki:Circumcircle) of BCA′, and O<sub>A</sub> that of AB′C′. The angle BQ<sub>A</sub>A′ is `2z`, because a central angle is twice the angle on the circle subtending the same arc. Since Q<sub>A</sub> is a circumcentre, triangle BA′Q<sub>A</sub> is isosceles, so the angle Q<sub>A</sub>A′B is `(180 − 2z)/2 = 90 − z` — this is Mongodi's repair to Dergiades' argument. Together with the angle BA′C′ `= 60 + z`, the angle Q<sub>A</sub>A′C′ is exactly 150°. In an equilateral triangle that makes Q<sub>A</sub>A′ an [angle bisector](wiki:Angle_bisector) at A′ and therefore the perpendicular bisector of B′C′. It must pass through O<sub>A</sub>. The same argument at the other two vertices puts all three lines at the centre of Morley's triangle.

## Reading the old applet

The six dots are the six [incenters](wiki:Incenter) or circumcentres chosen by the radio buttons. The applet's “Triangles” and “Napoleons” boxes act on two triangles made from these six centres, not on the seven Morley triangles: [Napoleon's theorem](wiki:Napoleon%27s_theorem) supplies the equilateral triangles built outwards on their sides. One quirk stays: an “incircle” is drawn with radius equal to the mean of its three distances to the sides, and a circumcircle with the mean of its three vertex distances. The original five line-mode radios had blank labels, so the ones here describe what the bytecode selects. Reset and “Set 1/3” are new conveniences; the applet only had the clickable counters and checkboxes.

:::tip
Try “Outer to Morley” with Circumcenters and one third: the three blue lines run through the middle of the small red triangle. Then change the top number to 2 and watch them drift apart.
:::
