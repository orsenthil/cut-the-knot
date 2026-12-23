---
game: "This is a picture to explore: move a point near a triangle and watch a partner point and a circle through six dots; there is nothing to win."
howToPlay: Drag A, B, C or P, or focus one and use the arrow keys. Tick the boxes for perpendicular lines, the circle and the angle marks; Reset starts over.
---

A triangle, a point P, and a second point Q hiding in the same picture. Drop perpendiculars from both points to the three sides and something surprising happens to the six feet. The live cut-the-knot page now shows a GeoGebra version; a 2010 Wayback capture still embeds Bogomolny's Java applet, and this page follows that applet's construction and switches.

## A partner point made from two angles

The [isogonal conjugate](wiki:Isogonal_conjugate) Q of P is found by reflecting the lines AP and BP in the angle [bisectors](wiki:Angle_bisector) at A and B. The applet draws equal-angle marks (tick *Angles*) to show the reflection, then meets the two new rays at Q. The logic test checked this construction against the barycentric formula `(a²/u : b²/v : c²/w)` on more than a thousand positions: the two answers agree to within `1e-7` of the size of the picture.

## Six feet, one circle

The page claims that the three feet from P and the three from Q all lie on one [pedal circle](wiki:Pedal_triangle), and that its centre is the [midpoint](wiki:Midpoint) of PQ. The test verified both claims on well-conditioned configurations: every foot is the same distance from that midpoint, and the circles drawn through P's feet and Q's feet have the same centre and radius. Right at a side the picture becomes ill-conditioned — Q then lands on the [circumcircle](wiki:Circumcircle) — so those boundary cases were left out of the numerical check.

## When the circle flattens into a line

If P is on the circumcircle of ABC, its isogonal partner is a point at infinity and the circle's radius becomes infinite. The three feet then line up on the [Simson line](wiki:Simson_line). The applet treats P as "on the circle" whenever its distance from the circumcentre differs from the radius by less than `2` units; the test checked both sides of that threshold and found the feet collinear for points exactly on the circle. Tick *Circle* with P on the circumference to see the line.

## Why the two pedal circles agree

The proof on the page uses a [cyclic quadrilateral](wiki:Cyclic_quadrilateral): since two feet see a side at right angles, angles subtending the same chord are equal. Isogonality then makes a pair of cross-feet concyclic, and repeating the argument for the other sides brings in all six feet. Their common centre is where the perpendicular bisectors of the segments joining P's and Q's feet meet — the midpoint of PQ.

:::tip
Put P on the circumcircle (the dashed circle): the pedal circle turns into a straight Simson line. Then move P just inside and tick *Circle* to watch the line close up into a circle again.
:::
