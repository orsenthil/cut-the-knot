---
game: "Two matching triangles and a point P make a third triangle. There is nothing to win: the new triangle always keeps the same shape."
howToPlay: "Drag a blue dot, or focus one and press the arrow keys. Tick \"Show names\" or \"Show hint\" to see more, and press Reset to start again."
---

Move any blue dot: the coloured lines change length and direction, yet the outline by P keeps the same corner angles as both given triangles. The live cut-the-knot page shows a still picture in place of the applet; the Java version was checked in the [29 August 2008 archive](https://web.archive.org/web/20080829200817/http://www.cut-the-knot.org/Curriculum/Geometry/DirectlySimilar2.shtml), which carries the same explanation and the `DirectlySimilar2` applet embedded twice, at 500 by 500 pixels.

## The claim on the page

Here `P + XY` means: start at P and make the same step that takes X to Y. The archived page says, exactly:

> Given two similar [triangles](wiki:Triangle) ABC and A'B'C' and a point P, let A<sub>1</sub> = P + AA', B<sub>1</sub> = P + BB', and C<sub>1</sub> = P + CC'. Then triangle A<sub>1</sub>B<sub>1</sub>C<sub>1</sub> is similar to ABC and A'B'C'.

It adds that for any two [directly similar figures](wiki:Similarity_(geometry)) S and S', the same construction traces a figure similar to both, and connects this to the Fundamental Theorem of Directly Similar Figures and to [spiral similarities](wiki:Spiral_similarity). The proof refers to a formula with m = 1 and l = &minus;1; the next section is that formula in words.

## Why subtracting matching steps keeps the shape

Write the points as [complex numbers](wiki:Complex_number). Directly similar triangles have one complex number q with Z'<sub>k</sub> &minus; Z'<sub>0</sub> = q (Z<sub>k</sub> &minus; Z<sub>0</sub>) for k = 1, 2: the same [rotation](wiki:Rotation_(mathematics)) and scaling from every corresponding vertex. For the page's new corners W<sub>k</sub> = p + Z'<sub>k</sub> &minus; Z<sub>k</sub>, the differences are

> `W<sub>k</sub> &minus; W<sub>0</sub> = (Z'<sub>k</sub> &minus; Z'<sub>0</sub>) &minus; (Z<sub>k</sub> &minus; Z<sub>0</sub>) = (q &minus; 1)(Z<sub>k</sub> &minus; Z<sub>0</sub>)`

One multiplier, (q &minus; 1), takes every side of ABC to the matching side of A<sub>1</sub>B<sub>1</sub>C<sub>1</sub>; that is exactly the page's l = &minus;1 against m = 1. The third triangle is also similar to A'B'C', because its sides are (1 &minus; 1/q) times theirs. If q = 1, the two triangles are translates: q &minus; 1 is zero and all three new corners land on one point. The page does not mention this case; the test counts it separately instead of calling it a counterexample.

## What the applet draws, and how this differs from Directly Similar 1

The canvas let you drag A, B, C, A' (= D), B' (= E) and P. It built C' (= F) from the two signed angles of ABC: rotate the ray D&rarr;E by the angle at A, rotate E&rarr;D by the angle at B, and cross the two lines. Then it drew A<sub>1</sub> = P + A &minus; A' and its two partners, the three matching links, and the new triangle. Note the sign: the page's AA' is A' &minus; A, while the canvas uses A &minus; A'. The two figures are half-turns of each other about P, so both have the same shape. *Directly Similar 1* instead used two squares given by opposite corners, had no checkboxes, used the page's sign, and never completed a third corner. This applet even keeps an unused `GetSquare` method copied from that sibling; the logic test ignores it. *Show hint* marks matching angles and links, and *Show names* labels the corners; both were off in the page's first copy and on in its second.

## What the logic test checks

The test writes the applet's layout, angle, rotation, intersection and translation methods a second time from the bytecode and compares them with the port over 644 canvas sizes, 2,025 structured and 5,000 random completions, and 5,000 translations. It then checks the page's claim over more than 5,000 configurations in three positions of P and over 5,000 independently generated directly similar figures (including a five-point figure). It also checks the collapse when q = 1, the missing third vertex when two dragged points nearly coincide, and that a mirror image &mdash; an *opposite* similarity &mdash; does not satisfy the direct-similarity claim. The port changes only the presentation: theme colours, larger dots, dashed outline for A'B'C' and a graceful empty picture instead of a Java exception when a triangle cannot be completed.

:::tip
Try dragging A' onto A. The two given triangles are then translates, and A<sub>1</sub>B<sub>1</sub>C<sub>1</sub> shrinks to one point at P.
:::
