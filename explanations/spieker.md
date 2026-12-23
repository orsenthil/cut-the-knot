---
game: "This is a picture to explore: three thick lines start from the middles of a triangle's sides, and they always cross at one point."
howToPlay: Drag a corner or the inside of the triangle, or pick a corner and use the arrow keys. Tick the boxes to show more.
---

Start at the middle of a side and draw a line parallel to the bisector of the opposite angle. This is a [cleaver](wiki:Cleaver_(geometry)). Where it comes out, it has cut the edge of the triangle into two equal lengths ([The Cleaver](../cleaver/) shows why). A triangle has three cleavers, and they always pass through one point.

## Why the three lines meet

Join the three midpoints to get the [medial triangle](wiki:Medial_triangle) (tick "circle"). Each of its sides is parallel to a side of ABC. So its angle at the midpoint of BC has arms parallel to AB and AC, pointing the opposite ways, and it equals angle A. Its [bisector](wiki:Bisection#Angle_bisector) is therefore parallel to the bisector of A. It also starts at the midpoint of BC, so it is the cleaver. The three cleavers of ABC are the three angle bisectors of the medial triangle, and angle bisectors meet at the [incenter](wiki:Incenter).

## The Spieker center

That meeting point is the [Spieker center](wiki:Spieker_center), also called the cleavance center. If `a`, `b`, `c` are the lengths of the sides opposite A, B, C, it is

> `S = ((b + c)A + (c + a)B + (a + b)C) / 2(a + b + c)`

Bend a uniform wire into the triangle and S is its [center of mass](wiki:Center_of_mass): each side weighs as much as it is long and acts at its midpoint, which gives the same weights as the formula. The circle in the picture has half the radius of the circle inside ABC. S also lies halfway between the incenter of ABC and its [Nagel point](wiki:Nagel_point), on the [Nagel line](../nagel-line/).

## What was checked, and what comes from the applet

The cut-the-knot page says that the cleavers are concurrent, that they meet at the incenter of the medial triangle, that each goes through a midpoint parallel to the opposite bisector, and that the medial triangle's sides are parallel to those of ABC. A program tested all of this on tens of thousands of triangles, leaving out those that are almost flat or tiny, and found no exception. It also compared this page's calculations with a second copy of the applet's own method.

Cutting the edge in half is not enough to go through S: a line from a corner can also halve the [perimeter](wiki:Perimeter), and such lines usually miss it. As in the applet, three corners in one line give no cleavers and no meeting point, and in a sliver whose circle has a radius under a third of a unit, the circle can be drawn too small. The letters are the applet's: D, E, F are midpoints, P, R, T the far ends of the cleavers, and K, L, M (with "premise") the ends of the angle bisectors, named only when clear of a midpoint. The applet drags corners with the mouse only; the arrow keys and the Reset button are new.

:::tip
Make two sides the same length. One cleaver swings round until it ends exactly at the corner between them. What happens when all three sides match?
:::
