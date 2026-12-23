---
game: Move a point inside a triangle and watch three new crossings always stay on one straight line; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and press the arrow keys (Shift for bigger steps). Press Hide names to change the labels, or New configuration to start again.
---

Move the green point and the picture changes completely, yet the three blue-crossing points never stop sharing a line. That line has a name: it is the polar of the point you moved. The original applet draws this same construction; the explanation below checks each claim it makes on the page.

## Building the cevian triangle

Start with a triangle `ABC` and any point `P`. Join each corner to `P` and extend the line until it meets the opposite side:

> `A' = AP ∩ BC`
> `B' = BP ∩ CA`
> `C' = CP ∩ AB`

Those three feet form the cevian triangle `A'B'C'`. The triangles `ABC` and `A'B'C'` are perspective from the point `P`. By [Desargues' theorem](wiki:Desargues%27_theorem) they are also perspective from a line: the crossings of their matching sides lie together. The applet takes `A0 = BC ∩ B'C'`, `B0 = CA ∩ A'C'` and `C0 = AB ∩ A'B'`; the page calls their common line the *polar* of `P`, and `P` the pole.

## Harmonic pairs, Ceva and Menelaus

The page says each foot and its crossing are harmonic partners on the same side. With signed lengths and the [cross-ratio](wiki:Cross-ratio) `(UVWX) = WU/WV : XU/XV`, its three equations are

> `(B C A' A0) = (C A B' B0) = (A B C' C0) = -1`

In length form this says `AC'/C'B = -AC0/C0B`, and likewise on the other two sides. Multiplying the three equalities gives one product equal to minus the other: [Ceva's theorem](wiki:Ceva%27s_theorem) (`= 1`, the cevians meet at a point) and [Menelaus' theorem](wiki:Menelaus%27_theorem) (`= -1`, three points on the sides line up) are the same statement seen from two sides. One line of the printed third ratio reads `(CAC'B B)`; the test confirms it must be `(CAC'B B0)`, a missing subscript zero, and the same typo appears in the words that follow it.

## What the logic test checked

At 177 grid positions of `P` and in 4,000 random pictures (including poles outside the triangle and randomly placed corners), the three crossings sit on one line to within `1e-9` of the board scale, the three cross-ratios are `-1`, the Ceva product is `1` and the Menelaus product is `-1`. The page also says "The converse is also true": a sweep of 11 choices of each foot on its side (`11³` pictures, 1,000 with finite crossings) found no case where the crossings line up without the cevians meeting, or the cevians meeting without the crossings lining up. A second transcription of the applet's own `Compute()` and `GeoSDoub.Intersect` agrees with this port at every tested picture, including the deliberately parallel ones where the applet returns NaN.

## The applet behind the page

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PolePolarTriangle.shtml) still carries the full explanation but no longer embeds a Java applet. A 2011 [Wayback snapshot](https://web.archive.org/web/20110514023555/http://www.cut-the-knot.org/Curriculum/Geometry/PolePolarTriangle.shtml) shows the `PolePolarTriangle` applet at 600 × 500 with `ShowNames=1`: four draggable points, one "Show names" checkbox and no messages. Its unused `ShowOnes` flag would have added A1, B1 and C1, but nothing ever switches it on, so no such points appear here either. Unlike sibling applets, moving a corner does not carry `P` along; this port keeps that quirk. The applet has no reset button, so the New configuration button here simply restores its opening positions, and dragging is kept just inside the board so no dot can be lost off screen.

:::tip
Try dragging `P` almost onto a side: the feet crowd together and the polar swings far away, but the three crossings keep in step. Then press Hide names and follow the bare lines.
:::
