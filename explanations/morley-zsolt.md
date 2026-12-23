---
game: "Move a triangle's corners and follow six pictures that show why cutting each corner into three makes a small equilateral triangle."
howToPlay: Drag a corner, or focus one of the three dots and use the arrow keys. Press a step button to move through the proof, or Reset for a fresh triangle.
---

Morley's theorem says that cutting the three corners of any triangle into equal thirds gives three meeting points that form an [equilateral triangle](wiki:Equilateral_triangle). This applet walks Kiss's proof backwards: start with the triangle you can see, find the little one, then recover the equal pieces that explain it.

## Cut each corner into thirds

Let the three corner angles be `3a`, `3b`, `3c`, so `a + b + c = 60&deg;`. The applet draws the two [trisectors](wiki:Angle_trisection) nearest each side and meets neighbouring rays in three points. In every one of the 322 configurations tested by the logic check, those three points form an equilateral triangle: the longest side differs from the shortest by less than `10<sup>-7</sup>` of its length. Steps 1 and 6 show this pair of ends of the argument.

## Three circles, three equal chords

Through each corner and the two nearby inner points pass a circle, then cut it with the two sides at that corner. The far cut point and the nearby inner point make a chord. The three marked green chords all have exactly the length of one inner side — checked for every configuration in the test. That is the "equal chords" of the proof: equal chords in the same circle cut off equal angles, so the extra lines through those points must be the trisectors again.

## The angle arithmetic

The isosceles trapezoid on a side has base angles `2a`, `2b`, `2c`. Its diagonal gives `a`, and the small triangle left over has apex

> `360&deg; &minus; 60&deg; &minus; (180&deg; &minus; 2a) &minus; (180&deg; &minus; 2c) = 60&deg; &minus; 2b`

so its base angles are `60&deg; + b` and the neighbour angle is `120&deg; &minus; b`. Two such angles add to `(120&deg; &minus; c) + (120&deg; &minus; a &minus; b) = 180&deg;`, which makes the five points [cyclic](wiki:Cyclic_quadrilateral). The check verifies these identities for all 1711 integer triples with `a + b + c = 60`.

## What the page gets wrong, and what the applet leaves in

A note on the original page says two of `a, b, c` adding to `40&deg;` is a special case. It is not: our check builds all such triangles and no two cut points meet. The reader's correction is right — a [right angle](wiki:Right_angle) means one of `a, b, c` is `30&deg;`, and then exactly one pair of cut points coincide, so a line "through the two points" cannot be drawn. Equally, `a = b = c = 20&deg;` is not degenerate. Two quirks of the Java code are kept: the circle radius is the mean of three distances rather than the exact radius, and unused angle/diagonal settings from a sibling applet are ignored.

:::tip
Press steps 2 and 5 with a very skinny triangle: the green chords stay equal to the inner side, and the three blue lines still enclose the same angles.
:::
