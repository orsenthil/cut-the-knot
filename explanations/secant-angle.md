---
game: Move three dots and compare the corner where two lines meet with the curved pieces of the circle they cut off; there is nothing to win or lose.
howToPlay: Drag the dots A, B and C, or pick one with the Tab key and use the arrow keys. Tick the boxes and press the buttons to try special pictures.
---

A [secant](wiki:Secant_line) is a line that cuts across a circle. Two of them through a point A cut two pieces, or arcs, out of the circle. We measure an arc by the angle it makes at the centre O. The corner at A is tied to *both* arcs, and where A is decides whether you add them or subtract them.

## Add inside, subtract outside

B and C are on the lines, and D and E are where the lines meet the circle a second time. When A is outside, B and C are the far points and D and E the near ones (if you push B to the near side, the names change places). Then:

> `A inside: ∠A = (arc BC + arc DE) / 2`
> `A outside: ∠A = (arc BC − arc DE) / 2`

Our test checked both rules for every way of picking two lines through four of 24 points on a circle (10,626 pictures with A inside, 19,800 outside), with the points named in every possible order.

## One extra line explains it

Draw DC. The angle BDC stands on arc BC, and angle DCE on arc DE, so by the [inscribed angle](wiki:Inscribed_angle) theorem each is half its arc. Now look at triangle ACD and use the [exterior angle theorem](wiki:Exterior_angle_theorem):

> `A outside: ∠BDC = ∠A + ∠DCE, so ∠A = ∠BDC − ∠DCE`
> `A inside: ∠BAC = ∠BDC + ∠DCE`

The original page writes these arcs as `arc(BDC)`. Read that as "the arc that angle BDC stands on", which is arc BC. It is not the arc that goes from B through D to C; that is the rest of the circle.

With *directed* angles and arcs, where turning one way counts plus and the other way minus, the two rules become one: `∠A = (arc B→C + arc D→E) / 2`. Inside, the two arcs turn the same way. Outside, they turn opposite ways, so adding them really subtracts.

## On the circle, and just touching

Put A on the circle: D and E slide into A, arc DE vanishes, and the angle is half of arc BC. This special case is the inscribed angle theorem, the one the others are built from.

If line AB only touches the circle, it is a [tangent](wiki:Tangent): B and D become one point, and the "outside" rule still holds. Now also put C straight across the circle from B. The angle ABC is a right angle, and so is angle BEC, because it stands on a [diameter](wiki:Thales's_theorem). It follows that `∠ABE = ∠BCE`.

Here the original page goes wrong by a half. It concludes that angle ABE, between the tangent and the line BE, has "the same measure as the arc BE" between them. It has half the measure of that arc, just like angle BCE: `∠ABE = ∠BCE = arc BE / 2`.

## A slip in the old applet

The Java applet sometimes lit up the wrong arc, the rest of the circle instead of the piece inside the angle, when a short arc passed the three o'clock position. Its test for "does this arc contain that point" forgot that angles start again at zero there. In our grid of 179,360 positions this happened in about 1.6% of them. This page always shows the arc the angle really cuts off.

Other changes: the three boxes start ticked (the applet started with them clear), a dragged point now sticks when it comes very close to the circle (for A) or to the touching position (for B and C), and the buttons make those special pictures exactly. The angle readouts are new too.

:::tip
Try this: put A inside, then drag it slowly out through the circle. Watch arc DE shrink to nothing at the edge and come back on the other side, now to be subtracted.
:::
