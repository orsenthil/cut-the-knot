---
game: A triangle with a square built on each side, and three special points that always end up on one straight line.
howToPlay: Drag the three corner dots anywhere. Switch the squares and the big circle on and off, then watch the three marked points stay on the red line.
---

Build a square on every side of a triangle, outside it, and join each corner to the centre of the square on the opposite side. The three joins meet in a single point. Build the squares inside instead and they meet in a second point. Every triangle also has a nine-point circle, through the midpoints of its sides. The surprise: the first point, the second point and the centre of that circle always lie on one straight line, however you drag the corners.

## Squares on the sides, and two meeting points

On side `BC` the outward [square](wiki:Square_(geometry)) has its centre half a side-length away from `BC`, on the side opposite `A`; the inward square's centre is the same distance toward `A`. Joining `A` to that centre, and doing the same at `B` and `C`, gives three lines that meet in one point. That the three lines concur is exactly the kind of statement [Ceva's theorem](wiki:Ceva%27s_theorem) settles: the ratios in which the lines cut the opposite sides multiply to 1. The meeting point for the outward squares is the first Vecten point; for the inward squares, the second.

## The nine-point circle

The circle through the midpoints of the three sides is the [nine-point circle](wiki:Nine-point_circle): the feet of the altitudes lie on it too, which is where its name comes from. Its centre is the midpoint of the segment joining the [circumcentre](wiki:Circumcenter) and the orthocentre, and its radius is half the circumradius. Switch it on above and watch the three midpoint dots sit on the dashed circle.

## Why the three points line up

Put coordinates on the corners and turn each side through a quarter turn to get its square's centre: on `BC` the outward centre is the midpoint of `BC` plus half the vector from `B` to `C` rotated by 90&deg;. Solving the two line equations gives each Vecten point, and the nine-point centre has equally simple coordinates; expanding the determinant formed by the three points gives 0, so they are collinear. Try the right-angled 3-4-5 triangle with corners `(0,0)`, `(4,0)`, `(0,3)`: the first Vecten point is `(6/7, 6/7)`, the second is `(&minus;6, 6)`, and the nine-point centre is `(1, 3/4)` — and indeed `(1, 3/4)` lies on the line through the other two.

## Where the straight line needs care

The line appears whenever the three points exist as single finite points, and two corners of that statement are worth knowing. If the three corners lie on one straight line there is no triangle at all: the squares collapse and there is no nine-point circle. And for some genuine triangles the three inward lines are parallel, or two of them lie on top of each other, so there is no single second Vecten point; with corners `(0,0)`, `(0,1)`, `(1,0)` all three inward lines are the same line `x + y = 1`. The first Vecten point, by contrast, always exists for a genuine triangle. In an [equilateral triangle](wiki:Equilateral_triangle) nothing dramatic happens to the line: all three points coincide at the centre.

:::tip
Drag the corners until the triangle is nearly equilateral, then pull one corner far away and watch the second Vecten point rush off across the board — the three points never leave their line. Switch every layer off: the line is still there.
:::
