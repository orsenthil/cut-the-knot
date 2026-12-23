---
game: Move a slanted box and compare the squares drawn on its sides with the squares drawn across it; there is nothing to win or lose.
howToPlay: "Drag a green corner or the middle dot, or focus one and use the arrow keys (Shift for bigger steps). Tick #1, #2 or colors, and press Reset to start over."
---

A slanted four-sided shape seems to hide its measurements from you, yet the squares built on its sides always add up to the squares built across it. This page is a [proof without words](https://www.cut-the-knot.org/ctk/pww.shtml) of that fact. The [live cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramIdentity.shtml) now embeds a GeoGebra applet instead of the Java applet; the 2017 [archived page](https://web.archive.org/web/2017id_/https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramIdentity.shtml) confirms that the original `ParallelogramIdentity` applet (600&times;500, with the &ldquo;Show&rdquo; checkboxes) was the source of this port.

## The claim, checked exactly

Write the two side directions as vectors `u` and `v`. The page states the [parallelogram law](wiki:Parallelogram_law):

> `||u - v||&sup2; + ||u + v||&sup2; = 2(||u||&sup2; + ||v||&sup2;)`

The logic test checked all `5,764,801` pairs of integer vectors with coordinates from &minus;24 to 24, plus 5,000 random parallelograms, with zero error up to rounding. It also checked both ways the page gives to recover the [scalar product](wiki:Dot_product) from lengths: `u.v = (||u+v||&sup2; - ||u-v||&sup2;)/4` and `u.v = (||u+v||&sup2; - ||u||&sup2; - ||v||&sup2;)/2`. The page's further statement that any [norm](wiki:Norm_(mathematics)) obeying the law comes from a scalar product is the Jordan&ndash;von Neumann theorem; it is a theorem about all norms, not something a numeric test of one norm can settle.

## Why the squares match

The diagonals of the parallelogram are the vectors `u+v` and `u-v`. Expanding their squared lengths with the [law of cosines](wiki:Law_of_cosines) makes the cross terms cancel: their sum is exactly twice `||u||&sup2; + ||v||&sup2;`, which is the sum of the squares on all four sides. The four side squares in view #1 and the rearranged pieces in view #2 show the same equality by cutting shapes rather than by algebra.

One sentence on the page needs correcting: it says that when the parallelogram is a rectangle &ldquo;its diagonals coincide&rdquo;. They do not coincide as segments &mdash; they have different endpoints &mdash; but they are equal in length, and that length squared is `||u||&sup2; + ||v||&sup2;`. So the equality really does reduce to the [Pythagorean theorem](wiki:Pythagorean_theorem). The logic test checks the true equal-length version 1,000 times and checks that the two diagonals stay distinct.

## Inside the drawing

Each side square is built by turning the opposite corner a quarter turn, so its four edges really are equal and meet at right angles; the test verifies this in 4,000 pictures and compares every derived point and every coloured piece with a second transcription of the applet's `Compute`, `ShiftPoints`, `DrawI` and `DrawII`. The port keeps two small applet quirks: the line colour of view #1 switches to a pale tone when &ldquo;Show #1&rdquo; is off instead of hiding the squares, and dragging the whole box changes only the horizontal part of the offset vector `V`, leaving its vertical part at zero. Handles are clamped a few board units inside the edge so none can be lost off screen, which the original did not do.

:::tip
Try making the two neighbouring sides equal length: the shape becomes a rhombus, and the two diagonals trade places visually while the two totals stay the same. Then tick &ldquo;Show colors&rdquo; and &ldquo;Show #2&rdquo; and drag the centre dot to watch the pieces slide into the second arrangement.
:::
