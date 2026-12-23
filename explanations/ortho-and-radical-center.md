---
game: Four points on a circle make a picture you can change, and nobody wins or loses.
howToPlay: Drag A, B, C or D around the circle, or focus a point and use the arrow keys. Press the buttons to show the hidden circles, the names or the right-angle mark.
---

Move a point around the circle. Two more circles and four straight lines rearrange themselves, yet the line from K to the centre O always meets the line from K to M at a right angle. It is a picture to take apart, not a game with a winner.

## The four points and the second crossing

A, B, C and D lie on one [cyclic quadrilateral](wiki:Cyclic_quadrilateral) with centre O. Draw the circle through O, B, C and the circle through O, A, D. They both pass through O and also through a second point K, which is where the two circles meet again. L is where AC crosses BD; M is where AB crosses CD. In the starting picture M lies to the right of the circle, but the claim does not need that.

## Why L sits on KM

Once K is known, the quadrilaterals ABLK and CDKL are cyclic too. So we have three circles: the original one through A, B, C, D, one through A, B, K, L and one through C, D, K, L. Their pairwise [radical axes](wiki:Radical_axis) are AB, CD and KL. Since AB and CD meet at M, M is the [radical center](wiki:Radical_center): it has the same power in all three circles. That puts M on the third axis, so L, K and M are in a straight line. The logic test checks the three powers in thousands of configurations.

## Why the angle is a right angle

An [inscribed angle](wiki:Inscribed_angle) is half the central angle over the same arc. Because OA = OD, the angle AKO equals ADO, and the angle ABL equals ABD. Adding gives `&ang;AKO + &ang;ABL = (180&deg; &minus; &ang;AOD)/2 + arcAD/2 = 90&deg;`. That is exactly the condition for KO to be [perpendicular](wiki:Orthogonality) to KL, and hence to KM. The test confirms both the right angle and the collinearity, including cases where AB is not a diameter and where BM &lt; AM or CM &lt; DM fails.

## What the checks found

The page's claim is true whenever the construction is genuinely there. Rarely, K falls within one pixel of O: the applet's `Other` method chooses whichever circle intersection is at least one pixel from O, so it then picks O itself and the picture collapses. The test counts those frames separately instead of calling them counterexamples. Two other small quirks are kept: the original page puts this applet on the page twice, once with names hidden and once with names shown; this port starts with names shown. The applet's "premise" checkbox only enlarges the O dot, and this port keeps that behaviour.

:::tip
Try Freeing A and B, then move a point until both olympiad inequalities fail. Press Right angle and watch the little corner at K stay square.
:::
