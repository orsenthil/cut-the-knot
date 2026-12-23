---
game: Drag three colored sticks around the board and watch three dashed lines keep meeting at a single point on one special circle. There is nothing to win or lose.
howToPlay: Drag either end of a stick to turn or stretch it, or drag its hollow middle dot to slide it (focus any dot to use the arrow keys). Tick the boxes to show the circle, triangles, and construction hints, then press Reset to start again.
---

Take any three directly similar figures in the plane — here represented by three directed segments `A₁B₁`, `A₂B₂` and `A₃B₃`. Each pair is linked by a [spiral similarity](wiki:Spiral_similarity), a rotation and scaling about one fixed center. Those three centers form a triangle with a remarkable property.

## Spiral similarities and the triangle of similitude

Let `O₁` be the center of the spiral similarity sending `A₂B₂` to `A₃B₃`, and cyclically `O₂` (`A₃B₃ → A₁B₁`) and `O₃` (`A₁B₁ → A₂B₂`). Extend the three segments into lines; they meet pairwise at `D₁`, `D₂` and `D₃`. Tick *constructions* to see how each center is found: the circles through `D₁A₂A₃` and `D₁B₂B₃` already cross at `D₁`, and their second intersection is `O₁`. The logic test checked this circle construction against the exact complex-number formula `(a₂b₃ - a₃b₂) / ((a₂ - b₂) - (a₃ - b₃))` across hundreds of configurations and found complete agreement.

## Perspective triangles on the circle of similitude

Triangle `O₁O₂O₃` is the *triangle of similitude*, and its [circumcircle](wiki:Circumcircle) is the *circle of similitude*. Tick *triangle*, *circle* and *perspective*: the two triangles `D₁D₂D₃` and `O₁O₂O₃` are always in [perspective](wiki:Perspectivity), meaning the three lines `D₁O₁`, `D₂O₂` and `D₃O₃` concur at a single point `U`, and `U` always lies on the circle of similitude. Fixing the three similar figures and sweeping homologous lines through all directions moves `U` all the way around that circle.

## Six points on one circle

By [Miquel's pivot theorem](wiki:Miquel%27s_theorem), the three circles `D₁A₂A₃`, `A₁A₂D₃` and `A₁D₂A₃` concur at a single point `V` (tick *hint A*), and the matching three `B`-circles concur at `W` (tick *hint B*). Because each circle also passes through the corresponding center `Oᵢ`, angle chasing proves that all six points `O₁, O₂, O₃, U, V, W` lie on the same circle of similitude. The original page also notes in passing that any two triplets of homologous lines produce directly similar triangles `D₁D₂D₃` whose own spiral similarity center lies on the circle of similitude; the logic test confirmed this too.

## Proof caveats and parallel segments

The original page writes its angle-chasing proof using undirected angles assuming quadrilateral `O₂VO₃U` is convex, and honestly points out that the quadrilateral need not be convex — in fact it is non-convex in a large share of random configurations, where [directed angles](wiki:Directed_angle) modulo 180° keep the proof valid without case splits. Also, the theorem assumes no two homologous lines are parallel: when two segments are parallel and equal (a pure translation), their center `Oᵢ` moves to infinity; when they are parallel with different lengths (a pure [homothety](wiki:Homothety)), the algebraic center still exists, but `Dᵢ` is at infinity so the applet's circle-intersection construction cannot draw it.

:::tip
Tick *names*, *triangle*, *circle*, *perspective*, *hint A* and *hint B*, then drag a segment's hollow midpoint to slide it: watch `U`, `V` and `W` glide around the circle of similitude alongside `O₁`, `O₂` and `O₃`.
:::
