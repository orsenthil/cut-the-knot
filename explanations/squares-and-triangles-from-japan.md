---
game: Five squares grow from three points on a line; move the points and compare the shaded triangle with the shaded square.
howToPlay: Drag a round point, or focus it and use the arrow keys (Shift for bigger steps). Tick the boxes to show the letters and a hint.
---

This is a [sangaku](wiki:Sangaku), a Japanese temple geometry problem: five squares are arranged as above, and the triangle `KMN` at the top has exactly the same area as the square `BEKH` at the bottom, however the three points are spaced. Tick *Show names* to see the letters.

## Two squares on a line, and one in the notch

Name the lengths `a = AB` and `b = BC`. The angles `ABE` and `CBH` add up to a right angle, because the angle `EBH` of the square takes the other 90&deg; of the straight line. So the right triangles `ABE` and `BCH` are [congruent](wiki:Congruence_(geometry)): `CY = CH = AB = a` and `XA = AE = BC = b`. By the [Pythagorean theorem](wiki:Pythagorean_theorem) the square `BEKH` has area `a&sup2; + b&sup2;`.

(The cut-the-knot page says &ldquo;angles `ABE` and `CBJ`&rdquo;. `J` is one of the hint points up by `K`; the angle meant is `CBH`.)

## First proof: follow the hint

Tick *Hint*. Below `K`, the triangles `EFK` and `GHK` are copies of `ABE`, with `EF = GK = b` and `FK = GH = a`. So `DF = 2b` and `GI = 2a`. Above `K`, turning the squares shows that triangle `JKM` is a copy of `DFK` and `KLN` a copy of `GIK`: `JK = a`, `JM = 2b`, `KL = b`, `LN = 2a`. Now cut the two corner triangles off the [trapezoid](wiki:Trapezoid) `JMNL`:

> `KMN = JMNL &minus; JKM &minus; KLN = (a + b)(2a + 2b)/2 &minus; ab &minus; ab = a&sup2; + b&sup2;`

The original page has `a` and `b` exchanged in these lengths (it says `EF = a`, `FK = b`, `DF = 2a`, `GI = 2b`, and so on through `LN = 2b`). Those are right only when `a = b`. The pairs of equal sides it names are correct, and since the area formula treats `a` and `b` alike, its answer is correct too.

## Second proof: draw the line DI

The four thin triangles `ABE`, `DEK`, `BCH` and `KHI` all have area `ab/2`. This is the Vecten picture: the triangles squeezed between squares built on the sides of a triangle have the same area as that triangle. For the same reason `KMN` matches the triangle `DIK`. And `DIK` is what remains when the trapezoid `DXYI` is cut from the pentagon `DXYIK`, which is made of three squares and four thin triangles:

> `KMN = DIK = (b&sup2; + a&sup2; + (a&sup2; + b&sup2;) + 4&middot;ab/2) &minus; (2a + 2b)(a + b)/2 = a&sup2; + b&sup2;`

The page also mentions a third proof, by Nathan Bowler, that needs no algebra. It has its own picture here: [Pythagoras With Vecten In Japan](../pythagoras-with-vecten-in-japan/).

## The picture and the old applet

The construction, the two boxes and the way the three points stay level follow the original Java applet, and the leftmost point is always `A`. The hint name `F` is left out when `F` and `G` are 10 units apart or less, as the applet did. Three things differ: there is a Reset button; a point stops where the squares would run off the board; and if a point leaps over another and lands exactly level with the third, the letters are put back in left-to-right order.

:::tip
Try this: from the starting picture, focus `C` and press Shift and the left arrow five times, so that it lands on `B`. One small square vanishes, `b = 0`, and the triangle and the square are still equal. Then make `a` and `b` about the same and watch `F` and `G` meet.
:::
