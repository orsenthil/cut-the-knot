---
game: "This is a picture, not a game: a triangle sits on a circle, a point P slides around the same circle, and a line goes from P to each side at one fixed angle."
howToPlay: Drag A, B, C or P around the circle, or focus a dot and use the arrow keys. Slide the angle and watch the trail left by the point where the two lines cross.
---

P is on the circle through A, B and C. From P draw a line to side BC at one fixed angle, and the same to CA and to AB; the three places they land are called A&prime;, B&prime; and C&prime;. The angle is the slider, and Q is the point diametrically opposite P. One note first: the original cut-the-knot page for this applet could not be found (the site&rsquo;s sitemap has no match and a web search finds nothing for its name), so nothing below is quoted from a page; the claims come from the applet&rsquo;s own code and from the logic test.

## A slanted Simson line

Wherever P is on the circle and whatever the angle, A&prime;, B&prime; and C&prime; lie on one straight line. At 90 degrees the lines to the sides are perpendiculars, and this is the classic [Simson line](wiki:Simson_line): the pedal triangle of a point on the circumcircle is flat. The generalized statement, that equal angles give a line too, is the one the picture shows; the test swept P right round the circle at every angle from 5 to 175 degrees and the triangle A&prime;B&prime;C&prime; never had an area bigger than rounding noise.

## Two lines, one circle

Do the same thing from Q, the antipode of P, and you get a second line. The two lines always meet at a right angle, again at every angle and every P (the test checked the dot product of their directions). As P runs round the circle, the meeting point runs round a circle too: its radius is `R / (2 sin &theta;)`, where R is the radius of ABC&rsquo;s circle and &theta; the slant angle, and its centre is the point `O + (1 &minus; i cot &theta;)(N &minus; O)`, with O the circumcentre and N the nine-point centre. In words: the circle of the meeting point is the nine-point circle scaled by `1 / sin &theta;` and turned about O. The trail of dots is that circle.

## Why 90 degrees is the special one

At 90 degrees the scale is 1 and the turn is none, so the trail is exactly the [nine-point circle](wiki:Nine-point_circle) of triangle ABC, the circle through the midpoints of its sides and the feet of its altitudes. The reason: the Simson line of P passes through the midpoint of P and the orthocentre H (the test checked this too), and the Simson lines of two antipodal points are perpendicular and meet on the nine-point circle. Slide the angle away from 90 and the same picture just grows: the circle is `1 / sin &theta;` times as big.

:::tip
Set the angle to 90 and drag P slowly round the circle. Then try 30 degrees: the two lines still cross at a right angle, but the trail circle is twice as big and its centre has moved.
:::
