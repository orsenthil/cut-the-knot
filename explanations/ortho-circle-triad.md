---
game: Drag the corners of a triangle and watch three circles that always come out the same size.
howToPlay: Drag A, B or C with a mouse or finger, or focus a corner and use the arrow keys. Press the buttons to show extra lines and circles, then press Check the claims.
---

Start with any triangle and mirror each corner in the two altitudes through the other corners. Three circles drawn through the new points always come out the same size. That is a theorem of Quang Tuan Bui, and the applet by Alexander Bogomolny illustrates it.

## The exact claim

Let H be the [orthocenter](wiki:Orthocenter) of triangle ABC. Mirror A in the altitudes BH and CH to get A<sub>b</sub> and A<sub>c</sub>, and define B<sub>a</sub>, B<sub>c</sub>, C<sub>a</sub>, C<sub>b</sub> the same way. The article says that the [circumcircles](wiki:Circumcircle) of A&nbsp;C<sub>b</sub>&nbsp;B<sub>c</sub>, B&nbsp;A<sub>c</sub>&nbsp;C<sub>a</sub> and C&nbsp;B<sub>a</sub>&nbsp;A<sub>b</sub> are [congruent](wiki:Congruence_(geometry)). The logic test checks this and the proof's other identities at the applet's start, at right and obtuse triangles, and at 2,000 random triangles: they hold every time.

> `radius(A C_b B_c) = radius(B A_c C_a) = radius(C B_a A_b) = |HO|`

## Reflecting the center

Let O be the [circumcenter](wiki:Circumcenter) of ABC, and let X, Y, Z be its [reflections](wiki:Reflection_(mathematics)) in AH, BH, CH. X is the circumcenter of A&nbsp;B<sub>a</sub>&nbsp;C<sub>a</sub>, the mirror image of ABC in its A-altitude, so OX is cut in half by that altitude. Since H lies on the altitude, `HO = HX`; the same argument gives `HO = HY = HZ`. Thus O, X, Y and Z sit on one circle centered at H, and that circle has radius `|HO|`. Press *Show circumcircles* to see O, X, Y, Z and the three mirrored copies of the big circle.

## Equal lengths, equal circles

The reflected triangles O&nbsp;B&nbsp;C and X&nbsp;C<sub>a</sub>&nbsp;B<sub>a</sub> are both isosceles with the same side lengths, and one is a shifted copy of the other. That gives `OX = BC_a = CB_a`, and in the same way `OY = CA_b = AC_b` and `OZ = AB_c = BA_c`. Those are exactly the side lengths needed to match up the triangles A&nbsp;C<sub>b</sub>&nbsp;B<sub>c</sub> with O&nbsp;Y&nbsp;Z, B&nbsp;A<sub>c</sub>&nbsp;C<sub>a</sub> with O&nbsp;Z&nbsp;X, and C&nbsp;B<sub>a</sub>&nbsp;A<sub>b</sub> with O&nbsp;X&nbsp;Y. Congruent triangles have equal circumcircles, and the three triangles on the right share the circle from the previous section, so the three circles on the left are congruent. Press *Show triangles* to see those matching triangles and their common circle.

## Honest edges

The live cut-the-knot page asks for Sun's Java VM and no longer runs its applet in an ordinary browser, so this port follows the original bytecode in `classes.zip`. Like the applet, it hides a circle when a mirrored point lands within one board unit of its corner, and it hides the circle through X, Y, Z when they collapse together (at an exactly equilateral triangle, or when H is a corner of a right triangle); the three main circles are still equal there. The test also reproduces the applet's fixed numeric cut-offs and confirms that they, not the theorem, cause those gaps.

:::tip
Try making a long, thin triangle, then press *Show altitudes* and *Show triangles*: the circles move a lot, but their three radii stay equal.
:::
