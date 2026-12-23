---
game: Three triangles are built from three dots on a straight line; watch the green corner always land back on that line. There is nothing to win or lose, only to explore.
howToPlay: "Drag a blue dot, or focus one and use the arrow keys. Tick \"Show names\" or \"Show hint\" to see the labels or the matching angles, and press Reset to start again."
---

Move the free dots and the third, green triangle changes shape completely. Its new corner still sits on the same straight line as A, B and C. The live cut-the-knot page still shows the old Java plug-in notice with this explanation; the same text and the `MoreSimilarTriangles` applet are preserved in the [10 July 2018 archive](https://web.archive.org/web/20180710153040/https://www.cut-the-knot.org/Curriculum/Geometry/MoreSimilarTriangles.shtml). The result and its proof are Nathan Bowler's.

## The exact claim

The page says, word for word:

> Suppose A, B, C are arbitrary points on a straight line and X is a point not on the line. Construct similar and similarly oriented triangles ABX and BCY. On line BX choose a point X', on line BY choose a point Y'. If triangle X'Y'Z' is similar to triangles ABX and BCY but with a different orientation then Z' is always collinear with A, B, and C!

The logic test checks this statement in **42,960** pictures: every combination of a grid of positions for A, B, C, X, X' and Y', plus 30,000 randomly generated pictures. There is no counterexample; the largest measured miss is `4.34 &times; 10<sup>&minus;11</sup>` board units. The special case `X' = X` and `Y' = Y` is included: then `Z' = Z`, the corner of the opposite-orientation triangle on XY, and it lands on the same line too.

## One rule makes every triangle

Put B at the origin of a [complex plane](wiki:Complex_number), let `A = &minus;L` with L real, and write X as z. If the two given triangles are [directly similar](wiki:Similarity_(geometry)), one multiplier does both jobs:

> `c = (X &minus; A) / (B &minus; A) = 1 + z / L`
> `Y = B + c (C &minus; B)`

To make the third triangle with the *opposite* orientation, complete it with the [conjugate](wiki:Complex_conjugate) of that multiplier: `F(P,Q) = P + c&#772;(Q &minus; P)`. This is exactly the applet's method: it copies the two base angles of ABX onto the new base, with the sign of the turn reversed, and intersects the two rays.

## Why the corner cannot leave the line

With C = m real and X' = sz, Y' = tY for real s and t (that is what sliding along BX and BY means), the completion becomes

> `F(X',Y') = sz + c&#772;(t&thinsp;cm &minus; sz) = t|c|<sup>2</sup>m &minus; s|z|<sup>2</sup>/L`

Every term on the right is a real number, so the point lies on the real axis through A, B and C. That is Bowler's argument in coordinates: the completion is a [linear map](wiki:Linear_map), its image cannot be the whole plane because B is already in it, and since the image also meets AB in a point other than B, the image *is* AB. Moving X, X' and Y' only changes the real numbers s, t and m.

## What this port keeps and what it changes

The Java canvas was 500 by 500 with six blue draggable dots, two checkboxes (*Show names* and *Show hint*), red and green triangles and a horizontal base line. Here the same geometry is drawn as theme-aware SVG with the same six handles; the two switches and a Reset button work the same way, and the dots are bigger and stay inside the frame so they can be pressed on a phone. No part of the rule is changed. Two small quirks are kept too: the applet refuses to complete a triangle when X' and Y' come within `0.1` board units (it copies X' instead), and it rejects an intersection at exactly `(0,0)`. Those are not counterexamples to the theorem; they are places where no genuine triangle is drawn. Near-flat triangles also make the old `acos` calculation lose digits, which the test records rather than hides; the complex formula in the section above stays exact there.

:::tip
Tick *Show hint*, then drag X' almost onto B and back: watch all three angle marks stay matched while the green corner slides along the base line.
:::
