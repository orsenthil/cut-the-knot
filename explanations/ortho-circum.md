---
game: "This is a picture, not a game: move the point P to see two triangles change together inside a circle."
howToPlay: Drag a blue point with a mouse or finger, or focus it and use the arrow keys. Tick the boxes to show the two triangles and the angle hints; press Reset to start again.
---

Draw a line from each corner of a triangle through a point P until it meets the [circumcircle](wiki:Circumcircle) again. The three new points make a second triangle. Drop perpendiculars from P onto the sides and you get a third one. Those last two triangles are always the same shape, and when P is the [orthocenter](wiki:Orthocenter), the three lines through P cut the second triangle's angles in half.

## Two ways to make a triangle

The three feet of the perpendiculars form the [pedal triangle](wiki:Pedal_triangle) of P. The other triangle comes from extending the three [cevians](wiki:Cevian) AP, BP, CP to their second meeting points X<sub>A</sub>, X<sub>B</sub>, X<sub>C</sub> with the circle: the circumcevian, or circumpedal, triangle. The applet finds each X by reflecting its vertex in the foot of the perpendicular from the circle's centre onto that cevian. Reflection keeps the distance to the centre, so X really is on the circle. The logic test checks all three crossings on 400 different drawings against a second, independent transcription of the applet's own arithmetic.

## Why the triangles match

The page says the pedal and circumcevian triangles are [similar](wiki:Similarity_(geometry)): angle A[P] equals the angle at X<sub>A</sub>, and so on around the two triangles. Tick Hint #1 to see the applet's four equal-angle pairs on the pink circles; tick Hint #2 for the matching pairs on the circumcevian triangle. The test compared all three angles and all three side ratios over 400 configurations with P inside and outside the circle: the angles agree to better than 10<sup>−8</sup> radians and the ratios to better than 10<sup>−8</sup>.

## What changes at the orthocenter

When P is the orthocenter H, each original cevian becomes an [angle bisector](wiki:Angle_bisector) of the circumcevian triangle: X<sub>A</sub>P bisects the angle at X<sub>A</sub>, and likewise at X<sub>B</sub> and X<sub>C</sub>. That is the page's exact claim. For an acute triangle H lies inside and the bisectors are interior; for an obtuse triangle H lies outside and the same cevian lines bisect the exterior angles, which is why the test accepts either. This is *not* the claim on the sibling OrthoCircumOrtho page: that applet illustrates Nagel's theorem, where the side of the orthic triangle is perpendicular to the radius drawn to the matching vertex. Both come from the same family of applets, but they are different theorems.

## A tiny drawing quirk

The applet's foot routine returns P itself when P is within √0.1 of a side's endpoint instead of projecting it onto the line. Very close to a vertex one foot is therefore snapped, and the exact angle equality can fail there. The port keeps that rule so its drawing matches the bytecode; the claim checks stay away from that tiny zone. The applet also averages the three distances from the circumcentre to get its radius, and the start position puts the vertices at multiples of 120° with P at their centre — an equilateral triangle, where P is already the orthocenter.

:::tip
Tick Pedal and Circumcevian, then drag P towards the middle of the triangle: watch the two triangles stay the same shape. Tick Hint #1 and Hint #2 to see the equal angles that explain it.
:::
