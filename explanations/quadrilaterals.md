---
game: Move the corners of a four-sided shape and watch its name change; there is nothing to win or lose.
howToPlay: Drag a corner dot or a side dot, or focus one and use the arrow keys (Shift for bigger steps). Press the Show buttons to add guides, and Reset to start again.
---

A four-sided shape can be a square, a kite, a dart, or something with no special name at all. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Quadrilaterals.shtml) still embeds the Java applet this port follows. The applet does not ask you to guess: it measures the picture and prints the most specific name it earns.

## Four measurements decide the name

The applet compares the four side lengths (within 1 board unit), the four corner angles (within 0.01 radians of a right angle) and the directions of opposite sides (within 0.005). It also draws the perpendicular bisector of each side and the internal bisector of each corner. If the first two bisectors meet where the last two do, within 0.5 board units, it says the shape is [cyclic](wiki:Cyclic_quadrilateral) or has an incircle.

> `cyclic: the four side bisectors meet at one point`
> `inscriptible: the four angle bisectors meet at one point`

Those two tests are the reason a [square](wiki:Square_(geometry)) gets a circle through its corners and a circle touching its sides. The logic test ran an independent transcription of the applet's whole classification over 6,000 random positions and 600 constructed shapes; every label agreed.

## The family tree, read inclusively

The page prefers the inclusive reading: a square counts as a [rectangle](wiki:Rectangle) and a [rhombus](wiki:Rhombus), and a [parallelogram](wiki:Parallelogram) counts as a [trapezoid](wiki:Trapezoid). Starting from a square and relaxing one property at a time gives the whole chart: equal corners make a rectangle, equal sides make a rhombus, parallel opposite sides make a parallelogram, and two equal neighbouring pairs make a [kite](wiki:Kite_(geometry)) (or a dart when it is concave).

The applet prints only one family name, so a square is announced simply as "square". It prints the original's spelling "bycentric" for a [bicentric](wiki:Bicentric_quadrilateral) quadrilateral, and it colours a kite's equal sides instead of adding the word "inscriptible". Those small quirks are kept here; the page's table of properties is still true for the shapes themselves.

## The claims, checked rather than copied

The page says the angles of a quadrilateral add to 360°, and that holds for the interior angles of every simple shape in the test (the applet measures the smaller angle at a concave corner, so the reflex supplement matters there). It says an [orthodiagonal](wiki:Orthodiagonal_quadrilateral) or inscriptible parallelogram is a rhombus, a cyclic parallelogram is a rectangle, equal diagonals force a rectangle, and two pairs of equal opposite angles or sides force a parallelogram. The test built 480 parallelograms and 200 pairs of equal angles and sides; each claim held, counting a square as the inclusive rhombus and rectangle.

The page also says every simple quadrilateral [tiles the plane](wiki:Tessellation). Half-turns about the four side midpoints compose to the identity, and four copies meet with a full 360° at each corner, which is exactly the needed local fit. For Nathan Bowler's construction the page says the quadrilateral stops being a parallelogram when D is not "the midpoint of AB"; D lies on BC, so that is a slip for the midpoint of BC. The test confirms the corrected reading: reflecting C in the perpendicular bisector of AD keeps one pair of opposite sides and one pair of opposite angles equal, and the result is a parallelogram precisely at the midpoint of BC.

## Why the guides help

The diagonals show whether they cross at right angles, the corner bisectors show where an incircle would sit, and the side bisectors show where a circle through all four corners would sit. For a trapezoid or parallelogram the two parallel sides are extended so the parallelism is visible. The applet also has a few harmless habits transcribed here: it opens at four corners chosen by integer division, treats determinants below one pixel as "parallel", and, when a centre cannot be found, falls back to a midpoint approximation so that a circle is still drawn.

:::tip
Try making a kite from the starting picture: drag D until it is the mirror of B across the line through A and C, then turn on the diagonals and watch the right-angle marks appear.
:::
