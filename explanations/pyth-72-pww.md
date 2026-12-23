---
game: Drag the corners of a right triangle and watch the two smaller squares be cut into coloured pieces that also fill the biggest square; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). Drag inside the triangle to move all three corners, and use Show names and Reset below.
---

This is proof 72 from Alexander Bogomolny's collection of proofs of the [Pythagorean theorem](wiki:Pythagorean_theorem): the one E. S. Loomis lists as geometric proof 25 and credits to J. Versluys (1914). The applet's own page is gone: `cut-the-knot.org/pythagoras/Pyth72PWW` answers 404 today (the Wayback Machine has no working copy of it), so this port was checked against the applet's bytecode and against the original Java applet run headless. The proof is still written up on the [Pythagoras index](https://www.cut-the-knot.org/pythagoras/index.shtml#72) under Proof #72, and the same picture survives as [Versluys' Proof by Dissection](https://www.cut-the-knot.org/pythagoras/PythLoomis25G.shtml).

## The picture is the proof

Write `a = |BC|`, `b = |CA|` and `c = |AB|`, with the right angle at `C`. A square stands on each side. The pieces cut from the two leg squares are drawn twice: once where they were cut, and once moved into the square on `c`. Every copy is a pure [translation](wiki:Translation_(geometry)) - same shape, same [area](wiki:Area) - so the two leg squares together hold exactly as much as the square on the [hypotenuse](wiki:Hypotenuse):

> `a² + b² = c²`.

## How the cuts are made

The line through `C` parallel to `AB` meets the side lines of the square on `c` at `Ma` and `Mb`; the segments `A-Mb` and `Ma-B` close the rectangle `A-B-Ma-Mb`, whose area is `c·h = ab` (twice the triangle's area). Each leg square is then cut along the sides of the big square and into strips. In the code the strips step along the vector `S2 − C`, where `S2` is where `C-Aq` meets `B-Ap`, and their number is `(int)(|Cq − B| / |S2 − C|)` when `a &gt; b` (with `A` and `B` exchanged otherwise). Java's cast to `int` throws the fraction away, so the last two pieces close the end. When the cutting lines are nearly parallel the count explodes and the applet hangs; this port caps it at 200 strips so the page always stays alive.

## What the test checked

The logic test (`porting/check-pyth-72-pww.mjs`) compares the port with a second transcription of the bytecode over 724 triangles covering both cut branches and both orientations. It also checks the proof's claims on right triangles built by the applet's own construction: the angle at `C` has zero dot product, `a² + b² = c²` holds to `1e-12` relative, every translated piece is its original plus one fixed vector, the pieces' areas add up to `a² + b²` and to `c²`, and a rasterised count shows the pieces cover the two leg squares and the big square once each, with no overlap. Eight positions are pinned to golden values produced by running the original Java applet, matching every coordinate to `1e-9`.

## The page's claims

The text that survives for this proof, on the Versluys page, says the dissection "can be carried out for all right triangles". That is true of the dissection, but the applet has one blind spot: its `CollectEqual` method is empty, so when the two legs differ by less than half a pixel it draws nothing new and the previous pieces stay on screen - stale, and wrong for the new triangle. This port draws no pieces in that band instead, and the test asserts that gap rather than hiding it. Everything else on the page is exact.

## Dragging and its quirks

Dragging `C` keeps it on the [circumcircle](wiki:Circumcircle) of the triangle, so the angle at `C` stays right by [Thales' theorem](wiki:Thales%27_theorem). Dragging `A` or `B` rebuilds `C` from the remembered angle at `A`, and if the triangle has turned over, `A` and `B` swap names - the status line says so. Dragging the whole triangle moves all three corners and does no such repair, so the triangle can stop being right-angled; the picture still draws, but the proof no longer applies.

:::tip
Drag `C` until the triangle is tall and thin: the number of pieces grows as the strip count does. Then make the legs equal and watch all the pieces disappear.
:::
