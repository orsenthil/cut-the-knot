---
game: "This is a picture to explore: two triangles share a base, and the line between the places where their heights meet always matches the line between their top corners. There is nothing to win or lose."
howToPlay: Drag the four dots, or focus one and use the arrow keys. Choose one or two triangles and tick the boxes to show names, heights, the statement, the premise or the hint.
---

Two triangles can share a side and sit on the same circle without being the same triangle. The heights of each triangle meet at a point; the surprising part is how the two such points move when you slide the top corners around the circle.

## The claim the applet suggests

The page says: "The line joining the orthocenters of two triangles that share a base and the circumcenter, is equal and parallel to the line joining their apexes." Here `ABC` and `ABD` share the base `AB` and the [circumcenter](wiki:Circumcenter) `O`, so `H` and `K` are their [orthocenters](wiki:Orthocenter). Equal and parallel means more than equal lengths: as vectors, `H &rarr; K = C &rarr; D`. The logic test checked that vector equality on all `16<sup>4</sup>` angular settings of the four points plus two thousand random settings (within 0.000001 board units); the claim held everywhere a picture could be drawn. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/OrthocentersInTwoTriangles.shtml) still embeds the Java applet, so no archive copy was needed to check the original wording.

## One triangle: the homothety

Write each corner as a vector from `O`. Then the orthocenter of `ABC` is `H = A + B + C`, and `M = (A + B)/2`, so `C &rarr; H = A + B = 2 OM`. That is the page's observation: the segment from a vertex to the orthocenter is twice the perpendicular from the circumcenter to the opposite side. It also follows from the [homothety](wiki:Homothety) at the [centroid](wiki:Centroid) `G` with ratio `&minus;1/2`: it sends `C` to `M` and the triangle to its [medial triangle</code>, whose altitudes meet at `O`. It sends `H` to `O` too — a step on the <a class="wiki-term" data-wiki="Euler_line" href="https://en.wikipedia.org/wiki/Euler_line" target="_blank" rel="noopener">Euler line](wiki:Medial_triangle). Tick "hint" in one-point mode to see the medial triangle and the lines `OH` and `CM`; `Q`, the midpoint of `CH`, makes `O M H Q` a [parallelogram](wiki:Parallelogram), so `CQ = QH = OM`.

## Two triangles: the parallelogram

The same observation gives `K = A + B + D` for the second triangle, so `D &rarr; K = A + B = 2 OM` as well. The two long segments `CH` and `DK` are therefore equal and parallel (two tick marks in the picture), while `H &rarr; K = (A + B + D) &minus; (A + B + C) = D &minus; C`: the short orange segments `CD` and `HK` are equal and parallel too (one tick mark). That makes `C H K D` a parallelogram. Tick "statement" to see both pairs; the status line measures them in board units.

## What is faithful, and what was added

The four dots slide on the original circle, exactly as the applet's own code projected them; the panel has the applet's "1 point"/"2 points" choice and its four boxes, and the guards that stop drawing when two corners come within 10 or 5 units are kept. The original page carries the applet twice, once with names off and once with `ShowNames=1`; this port starts with the four boxes unchecked, like the first one. Its geometry helpers (`GeoSDoub.NearestPoint`, `Intersect` and `FindCircumcenter`) were transcribed from the same bytecode that was checked above. The SVG board, the measured status line and the Reset button are new: the AWT applet had no text output and no reset control. There is no win, loss or message on the original page, so exploring the picture is the only outcome.

:::tip
Choose "2 points", tick "statement", then drag `D` around the circle: the dashed `HK` follows `CD` at every stop, and the double-ticked `CH` and `DK` stay equal.
:::
