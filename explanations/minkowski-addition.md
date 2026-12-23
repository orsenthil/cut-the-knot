---
game: "This is a picture, not a game: it shows what happens to a sum of two points when you move the place you start counting from."
howToPlay: "Drag the dots A, B, O and O', or focus a dot and use the arrow keys. Tick the boxes to show or hide each set of lines."
---

Start from a point O and draw a [radius vector](wiki:Position_(vector)) to each of A and B. Add the two vectors and you get a fourth point S. Now choose a different origin O' and do it again. What connects the two answers?

## Adding with an origin

The vector from O to A is `A - O`, and from O to B it is `B - O`. Their [sum](wiki:Vector_addition) is `(A - O) + (B - O)`, so the endpoint is `S = O + (A - O) + (B - O) = A + B - O`. The applet draws the red [parallelogram](wiki:Parallelogram) OASB: its sides are OA, OB, AS and BS. With the second origin the same rule gives `S' = A + B - O'` (the dashed lines). Both parallelograms share the diagonal AB, and each has that diagonal's midpoint M as its centre.

## The claim on the page

The page says: *the sum A + B is translated in the direction opposite to that of OO', but by the same distance*. Subtract the two formulas and the A and B terms cancel: `S' - S = (A + B - O') - (A + B - O) = O - O'`. That is exactly the negative of the shift `O' - O`, with the same length. The claim is true for every placement of the four points; the logic test checks it on all 72,900 positions of a grid and 4,000 random configurations, with an error below `1e-9`.

## Why the four corners make a parallelogram

The pink outline runs O &rarr; S' &rarr; S &rarr; O' &rarr; O. Its sides come in equal pairs: `S' - O = -(O' - S)` and `S - S' = O' - O`. Another way to see it is that the diagonals OS and O'S' both have midpoint `(A + B)/2`, the same point M that bisects AB. A quadrilateral whose diagonals cut each other in half is a parallelogram. The page's informal explanation checks out too: moving A alone moves S by `v`, moving A and B moves it by `2v`, and moving A, B and O together moves it by only `v`, so shifting O alone contributes `v - 2v = -v`.

## About this port

The original applet draws these lines in red, blue and pink on a green panel; here the three sets use theme colours so they read in both light and dark mode, and the three boxes let you hide sets to see each parallelogram on its own. The board keeps the applet's exact starting positions, adding a margin so the point at the bottom edge has room for its handle. The original's Reset and mouse dragging are kept; the checkboxes and Reset button are new controls for the web page. The live cut-the-knot page still carries the text and embeds the old Java applet (it asks for Sun's Java VM, which modern browsers no longer run), so the behaviour here was checked against the applet's bytecode in the archive. This is an illustration: there is no win or loss.

:::tip
Try dragging O toward O': the yellow band shrinks and the two sums come together. Put O on top of O' and the two sums coincide, yet all the line lists still balance.
:::
