---
game: "This is a picture to explore, not a game to win: a ball sits over a flat floor, and a circle on the floor is lifted up onto the ball along straight rays."
howToPlay: Move the three sliders to change the circle and the ball. Drag the picture to turn it, and use the wheel or the zoom buttons to come closer.
---

Draw a line from the top of a ball, N, down through a point of the floor. It leaves the ball at exactly one other point. That correspondence between the floor and the ball is a [stereographic projection](wiki:Stereographic_projection), and it turns circles into circles and keeps every angle, although it stretches lengths and areas.

## The formula behind the rays

Let the ball have radius 1 and let `d` be the height of N above the floor (`d = 2` when the ball rests on the floor at O, and `d = 2 + H` when the slider lifts it by H). The ray from N through the floor point `(x, z)`, with `&rho;&sup2; = x&sup2; + z&sup2;`, meets the ball again at

> `(2dx, d(dH + &rho;&sup2;), 2dz) / (d&sup2; + &rho;&sup2;)`

This is what the applet computes. It was compared, for every position of the height slider, with a plain "where does this line meet this ball?" calculation, and the two agree. The local stretching is `2d / (d&sup2; + &rho;&sup2;)`: 1 at O, one half at distance 2 when the ball rests on the floor, and ever smaller farther out, so lengths and areas are not kept, as the page says in passing.

## What the page claims

The page states a theorem with three parts, and the test checked each one with numbers (hundreds of circles and every height of the ball). All of them turned out to be true.

Angles are kept: two directions at a floor point meet at the same angle as their images on the ball (the page's proof shows that the triangle formed by the tangent line, the floor and the ray is isosceles, and that was checked too). A circle through N lands on a straight line of the floor, and every line comes from such a circle. A circle that misses N lands on a [circle](wiki:Circle): the images lie in one plane and are all the same distance from one centre. The proof's "same size" step is also right: the slice of the cone through E, level with the floor, is exactly as big as the circle on the ball. The circle in the floor is that slice scaled up from N.

This picture only draws the second case, a circle in the floor, since a circle in the floor can never go to a circle through N. Its image on the ball is a circle of radius `|A'B'|/2`, where A and B are the two ends of the floor circle's diameter along the axis. With the ball resting on the floor, the circle of radius 2 about O goes to the equator, the largest circle the ball has.

## Radical axes

For circles written `x&sup2; + y&sup2; + L(S) = 0`, with `L(S) = ax + by + c`, the [radical axis](wiki:Radical_axis) of S<sub>1</sub> and S<sub>2</sub> is the line `L(S<sub>1</sub>) &minus; L(S<sub>2</sub>) = 0`. The test confirmed the page's statements: the centre of such a circle is `(&minus;a/2, &minus;b/2)`, points of the line have equal power for both circles, it passes through the crossing points when there are any, it is at right angles to the line of centres, three such axes meet in one point, and the planes of the two lifted circles meet in a line whose projection is the radical axis, even when the circles do not cross.

## A model of inversion

With the ball resting on the floor, reflect a lifted point in the ball's equatorial plane and project it again. The point lands on the same ray from O, and the two distances multiply to 4: this is [inversion](wiki:Inversive_geometry) in the circle of radius 2. That is why circles go to circles.

:::tip
Try this: put the distance at 0 and slide the radius until the circle on the ball is as big as it can be. Then lift the ball with the height slider and watch the rays from the moved N: the circle on the ball stays a circle.
:::
