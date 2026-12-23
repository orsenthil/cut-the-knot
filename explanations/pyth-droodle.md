---
game: Spin a right-angled triangle with a square on each side and guess what the blue water is trying to show; there is nothing to win.
howToPlay: Drag the corners A, B or C, or focus one and use the arrow keys (Shift for bigger steps). Press Go to spin the wheel, Stop to hold it, Hint for the water, and Reset to start over.
---

A droodle is a picture with a question attached: *what is it?* The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythDroodle.shtml) still embeds this applet, but its only words say that the gadget physically demonstrates (without proving) a famous theorem and asks you to work out what it is. Its "Explanation" link points to the [proof index](https://www.cut-the-knot.org/pythagoras/index.shtml). A Wayback snapshot from 2006 has the same short text, so the details below were read from the applet's bytecode, not from a fuller article.

## Three squares on a right triangle

Start with a [right triangle](wiki:Right_triangle): A and B share a row, C and B share a column, so the corner at B is square. On each side the applet drops a perpendicular from the opposite corner, then lays off a length equal to that side. The four corners make a genuine [square](wiki:Square_(geometry)), pointing away from the triangle. Its [area](wiki:Area) is the side length squared: `a²`, `b²` and `c²`. The opening triangle has legs 50 and 90, so the three areas are 2500, 8100 and 10600. The logic test checked all four sides and all four right angles of every square at every sampled angle: none of them changed as the wheel turned.

## The pin in the middle

The wheel turns about the midpoint of the slanted side AC, marked by the small dot. Because the angle at B is right, that midpoint is the centre of the [circle](wiki:Circumcircle) through all three corners, and it is equally far from each of them. The applet adds about 1.75° per repaint. The pivot never moves, and neither do the sizes of the squares: the whole picture is a rigid rotation. The logic test compared this construction with a second transcription of the applet's own rotation and square code at 19,250 position-and-angle cases — including random, mirrored, tiny and huge triangles — with no disagreement.

## The theorem the gadget hints at

> `a² + b² = c²`, &nbsp; here &nbsp; `2500 + 8100 = 10600`.

That is the [Pythagorean theorem](wiki:Pythagorean_theorem). The test verified it for every right triangle in the sweep, and also verified that it fails for a triangle whose corner at B is not right — the right angle is the whole point. The spinning is only a demonstration: it shows the three square areas sitting together on a rigid frame, it does not explain why they must add up.

## What the water does — and does not — show

Hint paints the part of each square below the horizontal line through the pivot. At the opening angle that is all of the `a²` square, half of the `b²` square and a corner of the `c²` square: 8935 square units in all. One might guess that the water keeps its total volume as the wheel turns. That guess is false: the logic test swept a full turn and found the total varies by thousands of square units, because the line stays fixed while each square tilts and paints only what lies below it. What never changes is the square areas and their sum. The applet also keeps two small quirks faithfully: pressing Stop from Triangle leaves the triangle on screen (the old Demo flag was never set), and Hint is greyed out while Triangle is selected. The applet rounded its water polygons to whole pixels; this page keeps the exact lines. Triangle, Go, Stop, Hint, Turn once and Reset are the applet's controls, with Turn once and Reset added here for keyboard players.

:::tip
Press Go, then Hint, and watch one square tip out of the water while another fills; switch to Triangle and drag B until the short side becomes the long one.
:::
