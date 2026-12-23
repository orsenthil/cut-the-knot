---
game: Move the corners of one blue parallelogram and watch a tiled picture keep the same two area totals; there is nothing to win or lose.
howToPlay: Drag a blue corner or the blue outline, or focus one and press the arrow keys (Shift for bigger steps). Press Reset to bring back the starting picture.
---

Squares grow out of a parallelogram, and copies of the picture fit together to cover the plane. The surprise is that two area totals stay equal however you drag the corners. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramLaw.shtml) still embeds the Java applet this port follows; it calls the picture a tessellation suggested by the law of cosines, with an octagon hidden in its pieces.

## The claim, checked honestly

The page says the squares on the two diagonals equal the squares on its sides. Read *sides* as all **four** sides, and the claim is true: write `u = B &minus; A` and `v = C &minus; B` for two neighbouring sides. The diagonals are `u + v` and `v &minus; u`, so

> `|u + v|&sup2; + |v &minus; u|&sup2; = 2|u|&sup2; + 2|v|&sup2;`

That is exactly the square on each of the four sides, two of length `|u|` and two of length `|v|`. If you counted only the two sides meeting at one corner, you would get half that total. The logic test checked the page's claim on 729 gridded parallelograms and 30,000 random ones: the largest relative error was below `1e-12`. So the wording is right, but easy to misread.

## Why the law of cosines gives it

For the triangle with sides `u` and `v` and angle `&theta;` between them, the [law of cosines](wiki:Law_of_cosines) gives the two diagonals as `|u|&sup2; + |v|&sup2; &plusmn; 2|u||v|cos &theta;`. Adding them cancels the mixed term, which is the same cancellation behind the [parallelogram law](wiki:Parallelogram_law). In a rectangle `cos &theta; = 0`, both diagonals are equal and the identity becomes the [Pythagorean theorem](wiki:Pythagorean_theorem). The test verified both cosine formulas on 20,000 random parallelograms and the rectangle case.

## The tessellation and its octagon

The applet builds one coloured tile from the draggable triangle and repeats it in a 6-by-6 grid, skipping the middle cell. Its two translation steps are built from the same triangle, so the copies meet edge to edge: that is the [tessellation](wiki:Tessellation). Depending on where a tile sits in the grid, the applet uses one of two colourings — its Draw and ExtraDraw routines — and says an octagon appears in several decompositions. Both colourings use the same two square outlines; the test checks all 35 cells, the alternating pattern `(i + j + 9) % 3 == 1` and every fill point against a second transcription of the bytecode.

Two faithful details: the applet has no reset or keyboard controls, so the Reset button here restores its opening corners (250, 3h/7), (200, 3h/7 + 30) and (290, 3h/7 + 10) without changing the mathematics; and it lets a corner be dragged off-screen, whereas this port keeps every handle on the board. The coloured palette is the applet's red, yellow, blue, dark orange and cyan at half opacity, redrawn with modern SVG.

:::tip
Try making the parallelogram very thin: the two diagonal squares sway a lot, yet their total and the total of the four side squares still match exactly.
:::
