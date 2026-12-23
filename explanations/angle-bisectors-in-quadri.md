---
game: "This is a picture, not a game: four corners make a shape, and the lines that split angles in half keep three points in a straight line."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick the boxes to show angle marks, names or the extra points.
---

Move a corner and the picture changes completely, yet three points stay on one straight line. When the four corners sit on a circle, two more points land on that circle. The old article explains these two facts; its live page now shows still pictures where the Java applet used to be, so the same article is cited below.

## Four angles, four bisectors

X is where the lines halving angles CAD and CBD meet; Y is where the lines halving ACB and ADB meet. These are [angle bisectors](wiki:Angle_bisector) of angles made by a side and a diagonal, not of the four corners of the shape. U is AX ∩ DY, V is BX ∩ CY and G is where the diagonals AC and BD cross.

## Why U, G and V line up

G lies on both diagonals, so the angle at G in triangle ADG is one of a pair of [vertical angles](wiki:Vertical_angles). U is the [incenter](wiki:Incenter) of ADG and V is the incenter of BCG: each is where two of the triangle's angle bisectors meet. So GU and GV halve vertical angles, which makes them one straight line through G. The logic test finds `U, G, V` collinear to within a tiny drawing error on every convex quadrilateral it tries.

## When the corners lie on a circle

If ABCD is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), the bisector of angle CAD meets its [circumcircle](wiki:Circumcircle) again at the midpoint of the arc CD. The bisector of angle CBD picks out that same midpoint, so their meeting point X is on the circle. The same argument with arc AB puts Y on the circle too. The page's claim is confirmed: X and Y lie on the circumcircle whenever ABCD is cyclic. The drawing shows that circle when D is within one pixel of the circle through A, B and C, just as the applet did.

## Even without the circle

The old page adds a stronger version: take the circle through B, C and D. X lies on it exactly when A does, and then Y lies on it as well. In other words, the two facts above are really one fact about circles. The logic test checks this on hundreds of random quadrilaterals as well as on exactly cyclic ones; it holds in every case tried.

:::tip
Try ticking "Extra points" and dragging a corner until the circle appears: U, G and V stay in a row the whole time.
:::
