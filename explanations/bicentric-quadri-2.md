---
game: "This is a picture, not a game: four dots on a circle make a new four-sided shape, and we watch for a circle to appear around that new shape."
howToPlay: Drag the four dots around the circle, or focus one and use the arrow keys. Press the button to make the two diagonals cross at right angles, and tick the boxes to show extra lines and names.
---

Take four points on a circle, cross their diagonals, and drop four perpendiculars from the crossing to the sides. The little quadrilateral you get already has a circle inside it. The surprise here is a second, different fact: it gets a circle around it exactly when the two diagonals are at right angles.

## The shape we are building

Let ABCD be a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) on the circle w, and let P be where AC meets BD. From P drop perpendiculars to AB, BC, CD and DA; their feet are K, L, M and N. The article's **first** claim is that KLMN has an [incircle](wiki:Incircle): P is the point in the middle of it, and the four lines PK, PL, PM, PN halve its angles. That is true for every cyclic ABCD, whether or not the diagonals are perpendicular.

## The second claim: a circle around KLMN

The **second** claim is about a different circle. KLMN is cyclic &mdash; it has a [circumcircle](wiki:Circumcircle) through its four corners &mdash; **if and only if** ABCD is orthodiagonal, meaning AC and BD cross at right angles. This is not the same statement as the first: the incircle is already there in the starting picture, while the circumcircle is not. When the diagonals are perpendicular, the extensions of PK, PL, PM and PN meet the opposite sides at their midpoints; those midpoints form a rectangle (a [Varignon](wiki:Varignon%27s_theorem) rectangle), and K, L, M, N each sit on a circle with a diameter of that rectangle. Now KLMN has both circles, so it is [bicentric](wiki:Bicentric_quadrilateral).

## Why the right angle is necessary

For the other direction, look at the angles of KLMN. The four small quadrilaterals around P have right angles, so the angle at K plus the angle at M equals the angle APB, and the angle at L plus the angle at N equals the angle CPD. These are equal vertical angles, so the two sums add to twice the angle APB. A quadrilateral can have a circumcircle only when opposite angles add to a straight angle, which forces the angle APB to be a right angle. The logic test confirms this on hundreds of pictures: the four distances from the new centre to K, L, M, N agree to better than a trillionth of the radius exactly in the perpendicular cases, and differ otherwise.

## Does ABCD itself have to be cyclic?

No. The page notes that the converse does not use the circle w at all, and the logic test agrees: it builds many [orthodiagonal quadrilaterals](wiki:Orthodiagonal_quadrilateral) that are not cyclic and finds a circle through K, L, M, N in every one; nudging one corner off the right angle destroys it. This applet keeps ABCD on the circle so the picture is easy to drag. It also hints that the centre O of the new circle, the crossing P and the point E where KM meets LN lie on one straight line; the test finds that too. The small drawing tolerance in the applet (a dot product below 200) only decides when to paint the circle; the tests use a much tighter test for the exact claim.

:::tip
Tick "Show diagonals", then press the button and watch the green circle appear as the red diagonals become perpendicular.
:::
