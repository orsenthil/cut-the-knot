---
game: Two circles stand on a line and touch each other, a small circle fits between them, and a dashed circle through the two feet never moves as they change size.
howToPlay: Drag any of the four dots, or focus a dot and use the arrow keys. The two centres slide only up and down, and the other circle grows or shrinks to stay touching.
---

Change the sizes of the two standing circles and the little circle between them changes too. Remarkably, it always just touches one and the same dashed circle. This holds only while the two standing circles touch each other: that single condition is what pins everything down.

## Three circles on a line

Let the standing circles have radii `R1` and `R2`, and let `Q` have radius `r`. Call `x` the distance along the line from `A` to the foot of `Q`, and `y` the remaining distance to `B`, so `x + y` is the whole length `AB`. Two centres a radius apart vertically, plus [tangent](wiki:Tangent) circles, give three copies of the same pattern:

> `x&sup2; = 4&thinsp;R1&thinsp;r, &nbsp; y&sup2; = 4&thinsp;R2&thinsp;r, &nbsp; (x + y)&sup2; = 4&thinsp;R1&thinsp;R2`

For example, the centres of the left standing [circle](wiki:Circle) and of `Q` are `R1 + r` apart, with vertical gap `R1 &minus; r` and horizontal gap `x`, so `(R1 + r)&sup2; = (R1 &minus; r)&sup2; + x&sup2;`. The third identity is the standing circles touching: it says `AB&sup2; = 4&thinsp;R1&thinsp;R2`. From the first two, `(x + y) = 2&radic;r&thinsp;(&radic;R1 + &radic;R2)`, which is what makes the small circle's radius `r = 1 / (1/&radic;R1 + 1/&radic;R2)&sup2;`.

## The fixed circle and its 3-4-5 triangle

Let `M` be the midpoint of `AB` and let `O` be the centre of the dashed circle, a distance `h` below `AB`, on the opposite side from the standing circles. If the dashed circle has radius `R` and touches `Q` from inside, the [Pythagorean theorem](wiki:Pythagorean_theorem) applied to the two right triangles with vertices `O`, `M` and the foot of `Q` gives `h&sup2; + (x + y)&sup2;/4 = R&sup2;` and `(r + h)&sup2; + (x &minus; y)&sup2;/4 = (R &minus; r)&sup2;`. Subtracting leads to `2&thinsp;R&thinsp;r = x&thinsp;y &minus; 2&thinsp;r&thinsp;h`. Since `x&thinsp;y = 2&thinsp;r&thinsp;(x + y)` from the identities above, this simplifies to `R + h = x + y`.

So twice the leg `(x + y)/2` equals the hypotenuse `R` plus the other leg `h`. Write that as `a + c = 2b` for legs `a, b` and hypotenuse `c`. Squaring `c = 2b &minus; a` and using `a&sup2; + b&sup2; = c&sup2;` gives `3b = 4a`, and then the sides are `3`, `4` and `5` parts of one amount. Here `b = AB/2`, so the amount is `AB/8`: `h = 3&middot;AB/8` and `R = 5&middot;AB/8`. Neither depends on how the standing circles are sized, only on the fixed pair `A` and `B` &mdash; that is why the dashed circle never moves. Tick **Show extra** to see the triangle `OMB` divided into its 3, 4 and 5 equal parts.

## Turning the picture inside out

There is a shorter route. Invert in a circle centred at `A` that fixes `B`: the line `AB` stays itself, the left standing circle opens into a line parallel to `AB`, and the picture must fit exactly between that line and `AB`. The tangent from `B` to the image of `Q` then makes half its angle with `AB` have tangent `1/2`, so the full angle has sine `2&middot;(1/2) / (1 + (1/2)&sup2;) = 4/5`. The pre-image of that fixed tangent line is a fixed circle through `A` and `B` tangent to `Q`, and its radius is `AB / (2 &middot; 4/5) = 5&thinsp;AB/8` &mdash; the same dashed circle, with no algebra about `x` and `y` at all.

:::tip
Drag a centre all the way up and down, and swap `A` and `B` over by dragging one past the other: the dashed circle stays put (it flips to the other side of the line only if you drag the centres below the line), and the yellow touch point where `Q` meets it travels around both circles together.
:::
