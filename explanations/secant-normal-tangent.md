---
game: Find a place for the green point S where the straight line through it, set square to the line PQ, only just touches the circle. There is nothing to lose.
howToPlay: Drag S round the circle, or drag P and Q to change the picture. With the keyboard, choose a point with Tab and press the arrow keys (Shift for bigger steps).
---

P and Q are two points of a circle with centre O, and the line through them is a [secant](wiki:Secant_line). From a third point S of the circle, drop the perpendicular SN onto it. When does the line SN stop cutting through the circle and merely touch it?

## A tangent turns the radius flat

A [tangent](wiki:Tangent_lines_to_circles) at S is at right angles to the radius OS. SN is also at right angles to PQ, by the way it was drawn. So SN touches the circle exactly when `OS ∥ PQ`: S is at one end of the diameter parallel to PQ. There are two such places. The original page says there are two places “where SN is perpendicular (normal) to PQ”; that is a slip, because SN is perpendicular to PQ wherever S is. What is special in the two places is that SN is tangent.

## Two equal angles

Take the place nearer P, and let QT be a diameter. Triangle SOQ is [isosceles](wiki:Isosceles_triangle) (two sides are radii), so `∠OSQ = ∠OQS`. Since OS ∥ PQ, the [alternate angles](wiki:Transversal_(geometry)) `∠OSQ` and `∠PQS` are equal too. Hence `∠PQS = ∠SQT`, the three angles marked in the picture. At the place nearer Q the same argument with a diameter PT gives `∠QPS = ∠SPT`. The equal angles also mean that S is the middle of the arc PT, and OSNM is a rectangle, where M is the midpoint of PQ: `SN = OM` and `MN = OS`.

## Reading it backwards

Move S away from the nearer-P place by a turn of δ about the centre. The [inscribed angles](wiki:Inscribed_angle) ∠PQS and ∠SQT change by δ/2 each, in opposite directions, so for small δ they differ by exactly δ. Equal angles therefore happen only at the tangent place, and the picture counts SN as touching when OS is within 0.01 radian (about 0.6°) of parallel.

There is one exception, which the page's statement does not mention. If PQ is itself a diameter, T is the same point as P, and ∠PQS = ∠SQT for *every* S. The original applet only compares the angles, so it then shows the finished picture wherever S is. Here OS must also be parallel to PQ, and the two tangent places are then P and Q themselves, where S cannot be put.

## What was checked, and what changed

Our logic test compared this page with a second copy of the applet's calculation on every ordered choice of P, Q and S from a grid of points, and all round several hundred circles. Apart from the diameter case they agreed. Compared with the applet, the board is cropped to the middle of its canvas, names start switched on, a drag that comes very close to a touching place sticks to it, and points cannot be dragged on top of one another.

:::tip
Find one touching place, then drag P or Q a long way and find it again. Can you tell where it will be before you move S?
:::
