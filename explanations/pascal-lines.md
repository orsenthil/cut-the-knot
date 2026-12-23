---
game: Move six dots around a circle and watch three lines from a hexagon fall in a row; there is nothing to win or lose.
howToPlay: Drag a dot, or focus it and press the arrow keys (Shift for bigger steps). Press Permute to shuffle the order, pick Steiner or Kirkman and the coloured lines, tick the boxes for names and the hexagon, and press Reset to start over.
---

Six dots on a circle can be read as a hexagon in many orders. Somehow, for every order, three crossings of opposite sides land on one straight line; and certain triples of those lines land on one point. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PascalLines.shtml) still embeds the Java applet this port follows.

## Six points, sixty hexagons

Starting anywhere and going either way round the same six dots gives the same hexagon, so the `6! = 720` written orders collapse to `720 / (6 &times; 2) = 60` different ones. The logic test enumerated all 720 and checked the 60 survivors. The applet's Permute button shuffles the names among the dots; Reset puts them back in `A B C D E F` order.

## One line from any hexagon

Read the six dots in any order, say `A B C D E F`. Join the neighbours to make the six sides. Then cross side 1 with side 4, side 2 with side 5, and side 3 with side 6. [Pascal's theorem](wiki:Pascal%27s_theorem) says those three crossings are [collinear](wiki:Collinearity). The test measured the third crossing's distance from the line through the other two for all 60 hexagons on 160 circles: the worst error was under `1e-8` circle radii. Stretching the circle into an ellipse kept the result, as the page says it should for any [conic](wiki:Conic_section), because a stretch keeps crossings and lines.

The old applet joins the two crossings more than ten units apart and quietly falls back to its third and second crossings when none is far enough apart; it also treats a determinant below one pixel as parallel. Those choices are kept, with the same fallback, so the line you see is the one the Java code drew.

## Steiner's and Kirkman's triples

For the six lettered dots the page gives two special triples. Steiner uses `ABCDEF`, `ADEBCF` and `ADCFEB`; Kirkman uses `ABFDCE`, `AEFBDC` and `ABDFEC`. In each triple the three Pascal lines pass through one point. The test checked this on 40 fresh circles after every relabelling of the dots, and the largest determinant of the three line equations was under `1e-8`.

The page also says each of the 60 lines lies in exactly one Steiner triple and three Kirkman triples, giving 20 Steiner points and 60 Kirkman points. Relabelling the dots produced exactly 20 and 60 different triples, with those incidence counts, so the claim holds. It counts only these two families: a separate search found 260 triples of concurrent Pascal lines in all, 13 through each line. The page does not claim the two families are the only triple points, and the test keeps that distinction.

## What the old applet did

The Java canvas starts with Red and Steiner ticked, Names unticked and Hexagon ticked; the dots start at angles 0, 1.2, 2.5, 3.1, 4.9 and 5.5 radians and are stuck to their circle when dragged. All of that is kept. One display quirk is faithful too: with exactly two colours ticked the applet draws no hexagon at all, while one or three colours draw one or all three. Its circle radius is `min(width, height)/8`; this page draws the same angles on a larger circle so the dots are easy to grab. Nothing here is a game, so the first change simply marks the picture as explored.

:::tip
Try ticking all three colours in Steiner's view and watch the three lines cross at the bright dot, then switch to Kirkman and see the same six dots give a different meeting point.
:::
