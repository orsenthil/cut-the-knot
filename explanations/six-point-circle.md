---
game: One circle in a triangle picks up nine special points, and it keeps all of them however you pull the corners.
howToPlay: Drag the corners A, B and C, or use the arrow keys, and pick a four-corner shape to light up its six points.
---

Draw the three [altitudes](wiki:Altitude_(triangle)) of a triangle ABC. They meet at one point H, the [orthocentre](wiki:Orthocenter). Call the middles of the sides `M<sub>A</sub>, M<sub>B</sub>, M<sub>C</sub>`, the feet of the altitudes `H<sub>A</sub>, H<sub>B</sub>, H<sub>C</sub>`, and the middles of AH, BH, CH `A<sub>H</sub>, B<sub>H</sub>, C<sub>H</sub>`. All nine lie on one circle.

## Six points from one four-corner shape

In the shape ABCH the two diagonals, AC and BH, are at right angles. Join the middles of its four sides: `M<sub>C</sub>, M<sub>A</sub>, C<sub>H</sub>, A<sub>H</sub>`. Each joining line runs parallel to a diagonal, so the four make a [rectangle](wiki:Rectangle), and a rectangle sits on a circle whose diameters are its diagonals, `M<sub>A</sub>A<sub>H</sub>` and `M<sub>C</sub>C<sub>H</sub>`.

The angle `M<sub>A</sub>H<sub>A</sub>A<sub>H</sub>` is a right angle, because `A<sub>H</sub>` is on the altitude and `M<sub>A</sub>` is on the side it meets. By [Thales' theorem](wiki:Thales's_theorem), `H<sub>A</sub>` is on the circle too, and so is `H<sub>C</sub>`. The original page calls this the eight point circle of the shape: here its eight points fall together in pairs, leaving six.

## Three shapes, one circle

> <code>ABCH: A<sub>H</sub> M<sub>A</sub> H<sub>A</sub> and C<sub>H</sub> M<sub>C</sub> H<sub>C</sub>
> BCAH: B<sub>H</sub> M<sub>B</sub> H<sub>B</sub> and A<sub>H</sub> M<sub>A</sub> H<sub>A</sub>
> CABH: C<sub>H</sub> M<sub>C</sub> H<sub>C</sub> and B<sub>H</sub> M<sub>B</sub> H<sub>B</sub></code>

The original page says each group of three points alone fixes a circle, so two circles that share a group are the same. That is not always so. When AB and AC are equally long, `M<sub>A</sub>` and `H<sub>A</sub>` are one point, and two points do not fix a circle. The result is still true, for a better reason: the circles of ABCH and BCAH share a whole diameter, `M<sub>A</sub>A<sub>H</sub>`, so they are one circle. The third shape shares a diameter with each. This is the [nine-point circle](wiki:Nine-point_circle), and the three blue lines of All 3 cross at its centre N.

Nine points need not mean nine places. A triangle with two equal sides usually has eight places, an equilateral one six, and a right triangle five or fewer, since H sits on the right-angled corner. When the angles at B and C differ by 90 degrees, `A<sub>H</sub>` lands on `H<sub>A</sub>`.

## What else the circle knows

Its radius is half that of the circle through A, B and C, and N is halfway between H and that circle's centre, on the [Euler line](wiki:Euler_line) (in an equilateral triangle all these centres coincide). It is the circle round the triangle of side middles and round `A<sub>H</sub>B<sub>H</sub>C<sub>H</sub>`. It is also the circle round the triangle of feet, except in a right triangle, where two feet coincide and two places cannot fix a circle.

The original page speaks of a circle in the triangle. Only in an equilateral triangle does it stay inside; otherwise it bulges out across a side. With a wide angle, H and some feet lie outside the triangle too.

## Four points that take turns

H is the orthocentre of ABC, but C is also the orthocentre of ABH, and so on: each of the four points is the orthocentre of the other three. They form an [orthocentric system](wiki:Orthocentric_system), and the four triangles share their feet and their nine-point circle. The centre of the inscribed circle of a triangle and the centres of its three escribed circles are such a system.

The system of four needs a triangle with no right angle: with one, H falls on a corner and only three points remain. The logic test checked the statements on this page on thousands of triangles.

## How this differs from the applet

The applet gave up on H or the centre in some very thin triangles; this page works them out unless the three corners are exactly in line. The names A, B and C always show here, the lit points of the chosen shape are filled in, the corners stay on the board, and Reset is new.

:::tip
Try to squeeze the nine points into five places. Then find which triangles keep all nine points inside them or on their sides.
:::
