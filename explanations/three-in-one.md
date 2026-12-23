---
whatItShows: "One triangle and one point: the lines from the corners through the point cut the opposite sides, and three famous facts about triangles hide in that one picture."
howToPlay: "Drag a corner (A, B, C) or the point K, or focus a dot and use the arrow keys. Switch between Plain, Proof #1 and Proof #2 to see the two classic proofs."
---

A [cevian](wiki:Cevian) is a line from a corner of a triangle to the opposite side. Draw three of them, one from each corner, and let them meet at a point K. The picture that results is a single diagram for three classical theorems. This applet used to sit on cut-the-knot's [Ceva's Theorem](https://www.cut-the-knot.org/Generalization/ceva.shtml) page; the live page no longer embeds it, so the original was checked in the [archived 2013 copy](https://web.archive.org/web/20140111030735/http://www.cut-the-knot.org/Generalization/ceva.shtml).

## Cevians and Ceva's theorem

Write D for where AK meets BC, E for where BK meets CA, and F for where CK meets AB. [Ceva's theorem](wiki:Ceva%27s_theorem) says that AD, BE and CF meet in one point exactly when

> `(AF/FB)(BD/DC)(CE/EA) = 1`

Here the three lines meet at K by construction, so the product is always 1, wherever the dots are dragged. The logic test checks this at more than 3,500 regular positions (a grid over the whole picture plus random triangles), with signed lengths, and with ordinary lengths whenever K is inside the triangle.

## Proof #1: a line parallel to a side

Draw the line GH through A parallel to BC, meeting BE at G and CF at H. Four pairs of similar triangles give the page's proof in one breath:

> `AF/FB = AH/BC&nbsp;&nbsp; CE/EA = BC/AG&nbsp;&nbsp; AG/BD = AH/DC = AK/KD`

The last two say AG/BD = AH/DC, hence BD/DC = AG/AH. Multiply AF/FB = AH/BC, CE/EA = BC/AG and BD/DC = AG/AH: AH, BC and AG cancel, leaving exactly 1. The test checks each of those equalities, and the final product, at every position.

## Proof #2: van Obel's theorem

Draw through C the line parallel to BK, and let it meet AK at D′. Two facts follow:

> `AE/EC = AK/KD′` ([Thales](wiki:Intercept_theorem) in triangle ACD′)
> `DD′/DK = DC/DB` (triangles DCD′ and DBK are similar)

Together they give `AE/EC = (AK/KD)(DB/BC)`. Menelaus's theorem in triangle ABD, with the line F-C-K crossing it, gives `(AF/FB)(BC/CD)(DK/KA) = -1`, so `AF/FB = (AK/KD)(CD/BC)`. Adding the two:

> `AE/EC + AF/FB = (AK/KD)(DB + DC)/BC = AK/KD`

This is van Obel's theorem: the point K divides AD in the ratio of the sum of the other two side ratios. The test checks CD′ parallel to BK, the Thales ratio, and the sum at every position.

## One product, three theorems

The same expression appears in Ceva and in [Menelaus's theorem](wiki:Menelaus%27s_theorem), with opposite signs: for points D, E, F on the sides, `(AF/FB)(BD/DC)(CE/EA)` is `+1` exactly when the three cevians are concurrent, and `-1` exactly when D, E and F lie on one line. That sign is what separates "the three lines meet" from "the three points are collinear". Van Obel then reads the position of the meeting point along one cevian as a sum.

Drag K outside the triangle: Ceva's and Menelaus's products use directed lengths there, and the signed versions still hold. Put K exactly on a side and one ratio becomes 0 or infinite; the formulas are meant for K off the sides, so the test does not assert them at those positions. What never changes is the identity at the heart of it: the same three ratios, whichever theorem you read.

:::tip
Try putting K exactly at the middle of the triangle (the centroid): all three ratios are 1. Then drag a corner and watch AH/BC and BC/AG swap their roles in Proof #1.
:::
