---
game: "This is a picture to explore: two circles sit inside a triangle, and their centres line up with the sides together, in just one special place."
howToPlay: Drag A, B or C, or slide P along AB. Hunt for the place where both centres land on the sides, then tick Hint to see why.
---

Let P sit in the interior of side AB of triangle ABC. Circle A is the [circumcircle](wiki:Circumcircle) of APC, with centre O, and circle B is the circumcircle of BPC, with centre O′. The line AO′ meets circle A again at M, and the line CM meets circle B again at D. Drag P along AB: almost everywhere both centres are off their sides — but at one special place they land on them at the same moment, and there a bonus equality appears.

## The two centres line up together

O lies on AC exactly when AC is a diameter of circle A. By [Thales&rsquo;s theorem](wiki:Thales%27s_theorem), a point on a circle sees a diameter under a right angle, so this happens exactly when angle APC is a right angle. Because P is between A and B, angles APC and BPC add to 180°, so angle BPC is right at exactly the same moment — and that means BC is a diameter of circle B, i.e. O′ lies on BC. So `O on AC &hArr; O′ on BC`, and both happen exactly when CP is [perpendicular](wiki:Perpendicular) to AB: P is then the foot of the altitude from C.

That special place is inside the side AB only when the angles at A and B are both acute. If A or B is obtuse, the foot of the altitude falls outside the segment, and for every P inside AB both centres simply stay off their sides — the “both together” statement above is still true, with both sides false.

## Why M is the midpoint of CD

In the special position the hint shows two right angles. M is on circle A, so angle AMC subtends the diameter AC and is right; D is on circle B, so angle CDB subtends the diameter BC and is right too. Triangles CDB and CMO′ share the angle at C (the lines CO′ and CB are one line, and CD and CM are one line), so with their right angles they are [similar](wiki:Similar_triangles). Since O′ is the [midpoint](wiki:Midpoint) of BC, `CO′/CB = 1/2`, hence `CM/CD = 1/2`: M lies halfway along CD, and `CM = DM`. The equal pair is CM and DM — BM is a different length in general, and need not equal DM.

## A parallel that never breaks

The similarity also gives `MO′ ∥ BD` in the special position, but this one holds for *every* position of P in the interior of AB. Measure angles as directions of lines, modulo 180° (so an angle and its supplement count as the same statement): [inscribed angles](wiki:Inscribed_angle) on circle A give the direction from AM to CM as the direction from PA to PC, and on circle B the direction from CM to BD as the direction from PC to PB. Adding them gives the direction from PA to PB — which is no direction at all, because PA and PB are the same line AB. So AM, which is the line MO′, is parallel to BD always.

## Finding it on screen

Exact equality is a knife-edge: O is on AC only when P is exactly at the foot. On screen the special position is recognised a little generously — when the distances from O and O′ to the midpoints of AC and BC add to less than 2 board units, the circles thicken and the Hint box switches on. Near the foot the centres are nearly, but not exactly, on their sides. Nothing is drawn when P is within 2 units of A or B, because the two circles have no meaning with P at an end of the side.

:::tip
Try making angle A obtuse, then slide P along AB from end to end: the two centres never line up together, exactly as the foot-of-altitude picture predicts.
:::
