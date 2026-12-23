---
game: "This is a picture to explore, not a game to win: three circles cross the sides of a triangle, and you can watch where the six crossing dots go."
howToPlay: Drag the round dots (the hollow ones slide along their lines), or focus one and use the arrow keys. Tick Names to see which dot is which.
---

Take a triangle ABC and any point P. Draw the three lines from P to the corners and pick a point on each: A′ on PA, B′ on PB, C′ on PC. Now draw a circle through P, B′, C′ and see where it crosses line BC, in A<sub>1</sub> and A<sub>2</sub>. Do the same with P, C′, A′ on line CA and with P, A′, B′ on line AB. The six crossing points are [concyclic](wiki:Concyclic_points): one more circle passes through all of them.

## The lines from P are shared chords

The [power of a point](wiki:Power_of_a_point) V with respect to a circle is `VX · VY`, where a line through V meets the circle in X and Y, and it is the same for every such line. The circles through P, C′, A′ and through P, A′, B′ share the two points P and A′, so line PA is their [radical axis](wiki:Radical_axis): every point on it has equal power in both. The same holds on PB and PC, and P is the radical centre of all three circles.

## Why the six points share a circle

Corner C lies on line PC, so measured along that line its power in the circle through P, B′, C′ and in the circle through P, C′, A′ is `CP · CC′`. Measured along the sides instead:

> `CA<sub>1</sub> · CA<sub>2</sub> = CP · CC′ = CB<sub>1</sub> · CB<sub>2</sub>`

By the converse of the [intersecting chords theorem](wiki:Intersecting_chords_theorem), A<sub>1</sub>, A<sub>2</sub>, B<sub>1</sub>, B<sub>2</sub> lie on a circle X. Corner A then has the same power in X (along line CA) as in the circle through P, A′, B′ (along line PA), and so has corner B. So line AB is the radical axis of those two circles, and wherever the small circle crosses AB, circle X crosses it too: at C<sub>1</sub> and C<sub>2</sub>. The logic test confirmed every step of this on thousands of random drawings, with P inside and outside the triangle.

## An olympiad problem and nine points

The original page calls this a generalization of Problem 1 of the 2008 [International Mathematical Olympiad](wiki:International_Mathematical_Olympiad): with H the orthocentre, the circles through H centred at the midpoints of the sides cut those sides in six concyclic points. That is right. Two of those circles meet again on an altitude, which gives A′, B′, C′ with P = H, and the big circle is then centred at the circumcentre. The page also remarks that the theorem proves the [nine-point circle](wiki:Nine-point_circle) exists. Take the three small circles through H, the foot of an altitude and the midpoint of the same side: the six crossing points are exactly the three feet and the three midpoints. Both statements passed the test in acute and obtuse triangles.

## What the statement leaves out

“Let P be a point in the plane” is too generous. If P is on a side line, or A′, B′ or C′ falls on P, some three points are in a straight line or coincide and a small circle does not exist. “Sides” must mean whole lines: crossings often fall on an extension, shown dotted here. And a small circle may miss its line altogether. Then there are not six points, though if the other two circles do cross, their four points are still concyclic. Drag P up near B to see it.

The picture follows the Java applet. It draws the big circle through the first crossing point on each of the three sides, so it shows none when one of those is missing, or when two of them fall together. A circle through three points is dropped when their triangle has area under half a square unit; the applet instead kept showing the last circle it had, which this version does not. A hollow dot can be slid past the end of its segment, but it jumps back when P or its corner moves. Slide A′ out beyond A, then move A a little: A′ lands exactly on A.

:::tip
Slide A′, B′ and C′ about and watch the dashed circle follow. Then drag P outside the triangle: how far can you go before a small circle loses its side?
:::
