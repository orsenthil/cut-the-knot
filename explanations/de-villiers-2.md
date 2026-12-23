---
game: "This is a picture, not a game: four points on a circle make new four-sided shapes that can each hold a circle of their own."
howToPlay: Drag A, B, C or D, or focus one and press the arrow keys. Choose Primary or Secondary, tick what to show, and press Reset diagram to start again.
---

Move one corner and the whole drawing changes, yet two four-sided shapes keep being able to hold a circle. The old page calls this a droodle: the applet suggests a statement, while the article carries the proof.

## Two shapes, one circle

The four draggable corners stay on one [cyclic quadrilateral](wiki:Cyclic_quadrilateral). At each corner the applet draws the [tangent](wiki:Tangent) to that circle — the line that only grazes it. Meet the tangents in pairs and you get a new quadrilateral whose four sides all graze the same circle: it is [inscriptible](wiki:Tangential_quadrilateral). The faint lines in the picture are the [perpendicular bisectors](wiki:Perpendicular_bisector) of its sides; where neighbours meet gives the second, coloured quadrilateral.

## The claim on the page

The article states: “Given a quadrilateral ABCD, the perpendicular bisectors of its sidelines form a quadrilateral A₁B₁C₁D₁. If ABCD is inscriptible, then so is A₁B₁C₁D₁.” This is confirmed here, not just drawn: a shape can hold a circle exactly when its opposite sides add up to the same total ([Pitot's theorem](wiki:Pitot_theorem)), and its four distances from the [incenter](wiki:Incenter) to the sides must agree. The logic test checks both on 1,200 positions of the applet and on 3,000 other inscriptible quadrilaterals; both held every time. One degenerate case is a square: its four bisectors meet at a single point, so there is no second quadrilateral to speak of.

## Why the tangent lengths work

Let the lengths from A, B, C, D to the touching points of the [incircle](wiki:Incircle) be t<sub>A</sub>, t<sub>B</sub>, t<sub>C</sub>, t<sub>D</sub>, and the sides a, b, c, d. Then a = t<sub>A</sub> + t<sub>B</sub>, b = t<sub>B</sub> + t<sub>C</sub>, c = t<sub>C</sub> + t<sub>D</sub>, d = t<sub>D</sub> + t<sub>A</sub>, so c − d = t<sub>C</sub> − t<sub>A</sub>. With the inradius set to 1, the page's formula (3) says `2(FX − FW) = (c − d)t<sub>D</sub>`, where F is where the bisectors of AD and CD meet and X, W are the midpoints of those sides. Adding the four such differences gives `(c−d)t<sub>D</sub> + (d−a)t<sub>A</sub> + (a−b)t<sub>B</sub> + (b−c)t<sub>C</sub>`, which becomes `(t<sub>C</sub>−t<sub>A</sub>)(t<sub>D</sub>−t<sub>B</sub>) + (t<sub>D</sub>−t<sub>B</sub>)(t<sub>A</sub>−t<sub>C</sub>) = 0`. The test checks the signed form of formula (3) on every case it tries; the signs depend on which way along a bisector the distance is read.

## What the old applet did

The live cut-the-knot page still carries the Java `&lt;applet&gt;` tag and the full article, but a browser without Java shows only its fallback message, so the behaviour here follows the archived bytecode. Like the applet, we keep all four corners on one circle (the bytecode computes a random multiple of pi for D and then never uses it), start with the four Show boxes off except “tangency point joints”, and disable those boxes until Primary or Secondary is chosen. The applet's second embed turns names on by default; this page uses the first embed's setting. Its proof is credited to M. de Villiers, suggested by Jordan Tabov, while the applet itself is Bogomolny's; no third-party rights are claimed over it. The picture is the applet's dual view of the statement — the page says it only “may suggest” it — and the test above checks the stated perpendicular-bisector claim directly.

:::tip
Try Secondary with “tangency point joints”: the little circle drawn from two angle bisectors lands exactly on the four sides of the coloured quadrilateral.
:::
