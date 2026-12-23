---
game: One turn-and-stretch about the yellow dot carries one thick line onto the other; explore where the dot goes.
howToPlay: Drag the blue dots, or select one and use the arrow keys. Pick which lines to match, and tick Show Names to see the letters.
---

A turn and a stretch about the same centre is called a [spiral similarity](wiki:Spiral_similarity). Give it a segment AB and a segment CD, and ask it to take A to C and B to D. Where must its centre be?

## Two circles find the centre

Let the lines AB and CD cross at `P`. Draw the [circle through](wiki:Circumscribed_circle) A, C, P and the circle through B, D, P. They meet at P and at one more point, `O`. If the circles only touch, `O = P`; that happens exactly when AC is parallel to BD.

Why does it work? By the [inscribed angle theorem](wiki:Inscribed_angle), the lines OA and OC meet at the same angle as PA and PC, measured the same way round, and so do OB and OD compared with PB and PD. But PA and PB are one line, and so are PC and PD. So the turn from OA to OC equals the turn from OB to OD, which makes the angle from OA to OB equal the angle from OC to OD. In circle ACP the chord OP is also seen alike from A and from C, so the angle between AO and AB equals the angle between CO and CD. Two matching angles make triangles OAB and OCD [similar](wiki:Similarity_(geometry)): `OA / OC = OB / OD`.

## Where the original page needs care

The original page says there is exactly one spiral similarity taking one segment onto another. That is true once you say which end goes where (here A to C and B to D). Send A to D and B to C instead and you get a second one, turned by an extra half turn, with a different centre.

It also says the move becomes a plain slide whenever the two segments are equal and parallel. They must point the same way too. If AB and DC point the same way instead, A reaches C by a half turn about a centre.

Its proof says that in both of its cases the angles APC and BPD are equal. That is not so in every picture: when P lies inside one of AB and CD but outside the other, those two angles add to 180&deg;. The cases it lists are not the only ones, though its conclusion, that angle AOB equals angle COD, is right. Finally, "AOB is similar to COD exactly when AOC is similar to BOD" holds for similar triangles turned the same way round, not for mirror images.

## The same centre twice

Swap the partners: the spiral similarity that takes AB to CD has a twin, with the same centre, that takes AC to BD. Written with [complex numbers](wiki:Complex_number), the centre is

> `O = (AD &minus; BC) / (A + D &minus; B &minus; C)`

and swapping B with C leaves it unchanged. So O also lies on the circles through A, B, Q and C, D, Q, where Q is the crossing of AC and BD.

## Miquel's point

The lines AB, CD, AC and BD form a [complete quadrilateral](wiki:Complete_quadrilateral), or 4-line. Taken three at a time they make four triangles: ACP, BDP, ABQ and CDQ. When no two lines are parallel and no three pass through one point, their four circles all go through O, the [Miquel point](wiki:Miquel%27s_theorem). Choose Both to see it.

The original applet left a circle out when P landed exactly on one of the points; this page draws the circle it approaches, touching that line there. The Reset button, which picks a new place for D, is also new.

:::tip
Choose Both, then drag D until AC is nearly parallel to BD. Watch Q run off the picture while O settles onto P.
:::
