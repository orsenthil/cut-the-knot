---
game: "Change the triangle with the three big dots and watch the blue triangle in the middle: can you ever make its sides different?"
howToPlay: Drag a corner, or drag the inside to slide the whole triangle. You can also press Tab to pick one and use the arrow keys (with Shift for big steps).
---

Cut each angle of triangle ABC into three equal parts. Neighbouring cuts meet in the small green triangle A&prime;B&prime;C&prime;, where A&prime; is the one next to side BC. By [Morley's theorem](wiki:Morley's_trisector_theorem) it is always [equilateral](wiki:Equilateral_triangle). Den Roussel noticed in 1998 that a second equilateral triangle hides in the same picture.

## Roussel's triangle

Carry every cut on to the [circumcircle](wiki:Circumcircle). The line AC&prime; reaches it at A<sub>1</sub> and AB&prime; at A<sub>2</sub>; likewise B<sub>1</sub> is on BA&prime;, B<sub>2</sub> on BC&prime;, C<sub>1</sub> on CB&prime; and C<sub>2</sub> on CA&prime;. The three [chords](wiki:Chord_(geometry)) A<sub>1</sub>B<sub>2</sub>, B<sub>1</sub>C<sub>2</sub> and C<sub>1</sub>A<sub>2</sub> cross to make A<sub>0</sub>B<sub>0</sub>C<sub>0</sub>, and it is equilateral.

## Why: the sides are parallel

Look at the angle that line BB<sub>1</sub> makes with side A&prime;C&prime; of Morley's triangle. In triangle BA&prime;C&prime; it is

> `angle BA&prime;C&prime; = C/3 + 60&deg;`

Now let BB<sub>1</sub> cross the chord C<sub>1</sub>A<sub>2</sub> at P. An [inscribed angle](wiki:Inscribed_angle) on arc BC<sub>1</sub> is 2C/3, and one on arc A<sub>2</sub>B<sub>1</sub> is (A + B)/3. The angle between two crossing chords is the sum of these:

> `angle BPC<sub>1</sub> = 2C/3 + (A + B)/3 = C/3 + 60&deg;`

The two angles are equal, so C<sub>1</sub>A<sub>2</sub> is parallel to A&prime;C&prime;. The other two chords are parallel to the other two sides in the same way. So the big triangle has the same angles as Morley's, all 60&deg;. Cut-the-knot's page calls 2C/3 and (A + B)/3 the &ldquo;angular measures&rdquo; of the arcs. Measured from the centre of the circle the arcs are twice that, 4C/3 and 2(A + B)/3, and the angle at P is half their sum, which is the same thing.

## How big is it?

With R the radius of the circle, Morley's triangle has side `8R sin(A/3) sin(B/3) sin(C/3)` and the chord triangle has side

> `(2R/&radic;3) &times; [cos(120&deg; &minus; 2A/3) + cos(120&deg; &minus; 2B/3) + cos(120&deg; &minus; 2C/3)]`

The big triangle is the small one enlarged without any turning, with A<sub>0</sub> matching A&prime;. When ABC is equilateral the enlargement is `2 cos 20&deg;`, about 1.88; none of the thousands of other shapes tried gave a smaller one.

## Checked, and one shortcut

Every statement on the original page was tested on more than 7,000 triangles, and all of them held. The picture follows the original program, including a shortcut it takes when a corner of Morley's triangle sits almost exactly on the centre of the circle (as when the angles are 72&deg;, 54&deg; and 54&deg;). Near that shape it moves points by less than one unit of the 600-wide picture. Unlike the original, this page keeps the corners inside the picture and has a Reset button. When ABC is flat or nearly flat, parts of the circle can reach far outside the picture.

:::tip
Make one angle very wide. Morley's triangle shrinks, but the blue triangle stays large. Which shape makes the two most alike in size?
:::
