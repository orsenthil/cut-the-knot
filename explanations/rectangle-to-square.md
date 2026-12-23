---
game: Move three blue dots to build a rectangle and a square from the same line; there is no win or lose.
howToPlay: Drag a blue dot, or focus it and press the arrow keys (Shift for bigger steps). Press Show names to see the point labels, and Reset to start over.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RectangleToSquare.shtml) still embeds Bogomolny's Java applet. It draws a rectangle, a semicircle and a square at once, and the square's side is the [geometric mean](wiki:Geometric_mean) of two lengths on the line. This port follows the applet's own construction, including one small quirk described below.

## Building the picture

The three blue dots stay on one horizontal line because the applet moves all three to the same height whenever one is dragged. The left dot is A, the middle one is B and the right one is C. The rectangle ABDE hangs below the line. The semicircle has AC as its diameter, so its centre O is the midpoint of AC. F sits directly above B on that semicircle, and the square BF G H grows to the right of B. The pink quarter-circle at B has radius BC: it is the compass sweep that would carry C down to D if the rectangle were built exactly.

## Why the square's side is a geometric mean

In the [right triangle](wiki:Right_triangle) AFC, the angle at F is right because AC is a diameter of the semicircle. BF is the altitude from that right angle to the hypotenuse AC, so the altitude rule gives

> `BF² = AB · BC`

That is the [Euclid VI.13](wiki:Euclid%27s_Elements) construction the page mentions. The logic test verified the identity at every one of tens of thousands of grid positions where both lengths are at least one unit: F always lands on the semicircle, BF is always perpendicular to AC, and the square's area is always AB × BC. It is a different recipe from Euclid II.14, which builds the mean proportional first and then the rectangle, but both reach the same square in ideal geometry.

## Where the page is one unit off

The page says BC = BD and BF² = AB · BD, so the square should match the rectangle's [area](wiki:Area). The bytecode instead sets `BD = BC + 1` — one extra pixel in the original, one board unit here, presumably to keep the rectangle visible when BC is tiny. The test checked this at every position: BD − BC is always exactly 1, and AB × BD − BF² is always exactly AB. So the drawn rectangle is larger than the square by AB, and the page's two equalities hold only for the ideal picture with the +1 removed. The page also calls F the intersection of BD and the semicircle; F is on the line through BD extended above B, not on the segment BD itself. These are the applet's quirks, kept here deliberately.

## What is still true

The page's other claim is a theorem, not a measurement: any two polygons with equal area can be cut into matching pieces, the [Wallace–Bolyai–Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem). So a square of area AB × BC can always be dissected into the ideal rectangle of the same area; the semicircle just gives a neat way to find its side with a compass and straightedge. When either AB or BC is shorter than one unit the applet draws a square of side zero instead, and this port does the same. The applet has no Reset button: the one here restores the opening picture and keeps the checkbox. Its silent canvas also becomes a spoken status line, and labels that would land on top of each other are hidden to keep the small screen readable.

:::tip
Drag B close to A, then close to C, and watch the square shrink at both ends. Press Show names to see where F and O land on the semicircle.
:::
