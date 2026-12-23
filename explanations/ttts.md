---
game: "This is a picture, not a game: a circle, a point outside it, and a surprise about three dots in a row."
howToPlay: Drag P left or right, Q up or down, and C anywhere, or focus a dot and use the arrow keys. Press Statement to pick out the two halves that come out equal.
---

Drag C around outside the circle. The two dots where its tangents touch the circle move, the three secants from P swing round, and yet the red dot C&prime; stays exactly halfway between A&prime; and B&prime;. This is a [droodle](wiki:Mathematical_droodle): a picture that hides a theorem. P slides sideways, Q slides up and down, and C is free.

## The claim

Peter Y. Woo&rsquo;s problem (Math Magazine, 1998) says: let PQ be a [diameter](wiki:Diameter) of a circle, with A and B the touchpoints of the two tangents from an outside point C. Let the tangent at Q meet PA, PB and PC at A&prime;, B&prime; and C&prime;. Then C&prime; is the midpoint of A&prime;B&prime;. The equality `A&prime;C&prime; = C&prime;B&prime;` holds in every ordinary case, including positions the problem does not ask about &mdash; A and B on opposite sides of PQ.

## Invert in P

Richard Pfiefer&rsquo;s proof inverts in the circle centred at P with radius PQ. Under this [inversion](wiki:Inversive_geometry) Q stays put and the given circle &mdash; which passes through the centre P &mdash; becomes its tangent at Q. A goes to A&prime; and B goes to B&prime;, because the angle at A in the semicircle on PQ is a right angle, the tangent at Q is perpendicular to PQ, and the two right triangles PAQ and PQA&prime; are similar: `PA &middot; PA&prime; = PQ&sup2;`. That product is exactly what inversion asks for.

## The circle centred at C

Because CA is a [tangent](wiki:Tangent), the radius to A is perpendicular to CA, so the circle centred at C through A meets the given circle at right angles: the two circles are [orthogonal](wiki:Orthogonal_circles). Inversion sends it to a circle orthogonal to the tangent line, through A&prime; and B&prime;, and it sends the centre C to C&prime;. So the image circle is centred at C&prime; on the tangent itself, and the only circle through A&prime; and B&prime; centred on their own line has its centre at their midpoint. Hence `A&prime;C&prime; = C&prime;B&prime;`: inverting that circle gives a circle centred at C&prime; with radius C&prime;A&prime;.

## When the picture breaks

Drag C inside the circle and there are no tangents at all; only the circle and diameter are shown, with a message explaining why. A secant can also run parallel to the tangent at Q, which sends its crossing off to infinity; those secants are not drawn to a crossing, and the status line tells you to move a point a little.

:::tip
Press Statement, then drag C slowly across the line PQ until A and B swap sides. The two green halves stay equal the whole way.
:::
