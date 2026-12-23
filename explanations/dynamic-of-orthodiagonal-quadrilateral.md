---
game: "This is a shape to explore: a four-sided frame whose two diagonal lines cross at right angles. There is nothing to win or lose."
howToPlay: Drag the blue points, or focus one and use the arrow keys. Choose *Change location* to flex the frame without stretching its sides, or *Change lengths* to slide points along the diagonal lines instead.
---

Imagine the four sides as hinged rods. Drag one corner and the frame flexes, yet the crossing of the diagonals keeps its right angle. The side lengths alone decide whether that right angle is there &mdash; and hinging never changes the side lengths.

## The cross at P

Opposite corners A and C form one diagonal, B and D the other, and the diagonals meet at P. A quadrilateral whose diagonals are perpendicular is an [orthodiagonal quadrilateral](wiki:Orthodiagonal_quadrilateral). Write the side lengths as `a = AB`, `b = BC`, `c = CD` and `d = DA`, and the four pieces of the diagonals as `x = AP`, `y = BP`, `z = CP` and `w = DP`. Press Show statement or Show premise to see the four right-angle marks at P.

## The side lengths decide the right angle

Each corner triangle at P is right-angled, so the [Pythagorean theorem](wiki:Pythagorean_theorem) gives `x&sup2; + y&sup2; = a&sup2;`, `y&sup2; + z&sup2; = b&sup2;`, `z&sup2; + w&sup2; = c&sup2;` and `w&sup2; + x&sup2; = d&sup2;`. Adding the first to the third, and the second to the fourth, both sides come to `x&sup2; + y&sup2; + z&sup2; + w&sup2;`, so `a&sup2; + c&sup2; = b&sup2; + d&sup2;`.

The same equality also forces the right angle. For any quadrilateral, let `&alpha;` be the angle at P between PA and PB. The [law of cosines](wiki:Law_of_cosines) in the four corner triangles (neighbouring angles at P are supplementary, so their cosines differ in sign) gives

> `a&sup2; + c&sup2; &minus; b&sup2; &minus; d&sup2; = &minus;2(x + z)(y + w) cos&alpha;`

This holds only when neither diagonal has collapsed to a point: A &ne; C and B &ne; D, so that `x + z` and `y + w` are not zero. If A = C, for example, sides 1, 1, 2, 2 satisfy `a&sup2; + c&sup2; = b&sup2; + d&sup2;` even though there is no diagonal AC to be perpendicular to anything. With both diagonals present, the equality holds exactly when `cos&alpha; = 0` &mdash; that is, exactly when the diagonals cross at right angles. Signed lengths along the diagonals make the same algebra work when a corner is dragged past P and the shape dents in; the positive lengths above picture the case where P lies between opposite corners.

## Hinged sides keep the cross

In Change location mode, grabbing a corner freezes all four side lengths. The two neighbouring corners are rebuilt where circles of the right radii meet, always on the same side of the grabbed-to-opposite diagonal as they started, so the frame flexes without mirroring a corner through a diagonal. Frozen sides keep `a&sup2; + c&sup2; = b&sup2; + d&sup2;` true, and by the equality above the diagonals stay perpendicular however the frame flexes &mdash; a quadrilateral with the same hinged sides is orthodiagonal too.

There is a limit to the reach of a hinge. Drag a corner too far and the circles that place a neighbouring corner no longer meet: that corner stays put, a side is stretched for the moment, and the right angle can be lost. Dragging back within reach restores the frozen sides and the right angle at once.

## Sliding along the diagonals, and a cousin equality

In Change lengths mode a corner slides along its own diagonal line instead. The two diagonal lines never move and P stays fixed, so the right angle stays too, but the sides grow and shrink &mdash; and the new sides still satisfy `a&sup2; + c&sup2; = b&sup2; + d&sup2;`, as the four corner triangles keep showing.

A convex quadrilateral with an *incircle* touching all four sides has a cousin equality: the two tangents from any one corner to the circle are equal, and adding round the shape gives `a + c = b + d`, as the [Pitot theorem](wiki:Pitot_theorem) says. Hinging preserves that equality too. A [kite](wiki:Kite_(geometry)), with neighbouring sides equal in pairs, satisfies both equalities at once: its diagonals are perpendicular and it has an incircle.

:::tip
Turn on Show statement, switch to Change lengths and slide A along its diagonal: the sides change, the marks at P do not move. Then switch back to Change location, drag B far away until the hinge refuses, and bring it back.
:::
