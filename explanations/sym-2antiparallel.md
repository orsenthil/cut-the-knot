---
game: The dashed line and two coloured lines cross at the dot T. Watch the numbers to see whether the two coloured lines are ever different in length.
howToPlay: Drag the dot T along the dashed line, or drag a corner of the triangle. With a keyboard, focus a dot and press the arrow keys.
---

Take a triangle ABC and its symmedian from C. Pick any point T on it and draw two lines through T that cut the triangle's sides the &ldquo;wrong way round&rdquo;. However you slide T, the two lines come out exactly the same length, and so do the pieces of them on either side of T.

## Antiparallels and the symmedian

The [symmedian](wiki:Symmedian) from C is the mirror image of the median from C in the bisector of the angle at C. It meets AB at S, where `AS : SB = CA&sup2; : CB&sup2;`. A line is [antiparallel](wiki:Antiparallel_(mathematics)) to a side when it cuts the other two sides so that the small triangle it cuts off is similar to the big one, turned the other way. The applet builds it as a line through T parallel to the tangent of the circumcircle at the corner, which is the same thing: for MR, the four points R, M, B and C lie on one circle. The test checks this by the power of the point (`AR&middot;AB = AM&middot;AC`) on 20,000 random triangles. Careful with the page's wording: MR cuts the sides AB and AC, so it is antiparallel to BC, and LN is antiparallel to CA. The third line UV, the hint, is the one that is antiparallel to AB.

## Why MR = LN

The symmedian bisects every antiparallel to AB, so T is the midpoint of UV and `TU = TV`. The little triangle RTN has equal base angles at R and N, so it is isosceles and `TR = TN`. In the same way `TL = TV` and `TM = TU`. Put it together:

> `MR = TM + TR = TL + TN = LN`

You get more than was asked for: the pieces cut off by the symmedian match as well, `TM = TL` and `TR = TN`. The test confirmed each of these equalities on 20,000 random triangles and positions of T. It also found that `MR = LN` still holds when T is on the extended symmedian, outside the triangle, and that `MR = TM + TR` holds whenever T lies between M and R.

## The third antiparallel

UV is as long as MR only for one position of T. The [symmedian point](wiki:Lemoine_point) K is where the three symmedians cross. When T is at K it lies on the symmedian from A and from B as well, so the same argument applies at every corner, and by transitivity all three antiparallels through K have the same length. The button puts T there. Elsewhere on the symmedian from C, UV is generally a different length: the test finds this on nearly all of the random triangles, so the claim is about K only.

:::tip
Press &ldquo;T to symmedian point&rdquo; and watch all three numbers become one. Then drag T away and see which two stay together.
:::
