---
game: Drag the shared point and the three dots on the line, and watch the three circle centers stay on a single circle through the shared point. There is nothing to win or lose.
howToPlay: Drag any dot, or focus it and use the arrow keys. Dragging a dot on the line up or down moves the whole line; tick the boxes to show names, the angle hint, and the chord midpoints.
---

Draw three circles that all pass through one point `A`, and require their other three pairwise intersections `B`, `C`, `D` to lie on a straight line. Label their centers `O₁` (the [circumcenter](wiki:Circumcenter) of `ABC`), `O₂` (of `ABD`) and `O₃` (of `ACD`). No matter where you drag the points, `A`, `O₁`, `O₂` and `O₃` are always [concyclic](wiki:Concyclic_points).

## The angle-chasing proof

Tick *names* and *hint* on the starting diagram. The line of centers `O₁O₂` is the [perpendicular bisector](wiki:Perpendicular_bisector) of the shared chord `AB`, so it cuts the central angle `∠AO₂B` in half. By the [inscribed angle theorem](wiki:Inscribed_angle) in circle `O₂`, that central angle is twice the inscribed angle `∠ADB`, which gives:

> `∠AO₂O₁ = ∠ADB` &nbsp;and&nbsp; `∠AO₃O₁ = ∠ADB`

Since `O₂` and `O₃` see segment `AO₁` under the same angle, the four points `A, O₁, O₂, O₃` lie on one circle.

## Equal or supplementary?

The source page rightly warns that plain unsigned angles change case when you reorder `B`, `C` and `D` along the line. Exhaustive checks across all six orderings pin down what happens: `∠AO₃O₁ = ∠ADB` in every configuration, whereas `∠AO₂O₁` equals `∠ADB` when `B` and `C` lie on the same side of `D`, and flips to its supplement `180° − ∠ADB` whenever `D` lies between `B` and `C`. In that supplementary case, `O₂` and `O₃` sit on opposite sides of chord `AO₁`, so opposite angles of the quadrilateral add to `180°` and `A, O₁, O₂, O₃` are still concyclic. The book's similarity claim from *Mathematical Quickies* (#184) also holds across all six orderings: triangles `ACD` and `AO₁O₂` are always similar (as are `ABD ∼ AO₁O₃` and `ABC ∼ AO₂O₃`).

## The Simson-Wallace converse

With *hint* checked, tick *midpoints* to show the midpoints `M_b`, `M_c`, `M_d` of segments `AB`, `AC`, `AD`. Because `O₁O₂ ⊥ AB`, `O₁O₃ ⊥ AC` and `O₂O₃ ⊥ AD`, those three midpoints are the feet of the perpendiculars dropped from `A` to the three sides of triangle `O₁O₂O₃`. Scaling the line `BCD` by half toward `A` puts all three feet on a single line parallel to `BCD` — a [Simson line](wiki:Simson_line). By the converse of the Simson-Wallace theorem, collinear feet immediately force `A` to lie on the circumcircle of `△O₁O₂O₃`.

:::tip
Turn on *names*, *hint* and *midpoints*, then drag `D` between `B` and `C`: watch `∠AO₂O₁` jump from equal to supplementary while the three blue midpoints stay lined up horizontally.
:::
