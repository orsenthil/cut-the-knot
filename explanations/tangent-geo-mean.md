---
game: Three dots sit on a circle and three shorter lines drop from one of them; there is nothing to win or lose.
howToPlay: Drag the dots A, B and P to change the picture, or focus a dot and use the arrow keys. Tick the boxes to show the right angles, the matching angles or the helper circles.
---

Pick two points on a circle and call them `A` and `B`. From a third point `P` on the circle, drop a perpendicular to the chord `AB` and call its foot `Q`. Drop two more perpendiculars to the lines that just touch the circle at `A` and at `B`; their feet are `R` and `S`. The surprising part is that `PQ` is the [geometric mean](wiki:Geometric_mean) of `PR` and `PS`, whatever the three points are.

## Two circles hiding in the figure

Both `PQ` and `PR` are perpendicular to sides of the quadrilateral `ARPQ`, and its angles at `Q` and `R` are opposite right angles. That makes it a [cyclic quadrilateral](wiki:Cyclic_quadrilateral); the "helper circles" box draws its circle, and the same is true of `BSPQ`. The logic test checked all four right angles and that each circle really passes through its four points, for thousands of figures.

## The chain of equal angles

Inside the first circle, angles standing on the same chord are equal: `∠RAP = ∠RQP` and `∠PAQ = ∠PRQ`. Inside the second, `∠SBP = ∠SQP` and `∠PBQ = ∠PSQ`. A [tangent](wiki:Tangent) and a chord make the same [inscribed angle](wiki:Inscribed_angle) as the far side of the chord, so `∠RAP = ∠ABP`. The test verified every link in that chain for all sampled figures, including figures where `Q` lies outside the chord.

One honest correction: the original page writes these as ordinary angles between two rays. That is exact when `Q` lies on the segment `AB`. When `Q` falls outside it, some pairs become supplementary instead: for example with `A = (12, 28)`, `B = (35, 14)` and `P = (18, 95)`, `∠PAQ ≈ 63.8°` but `∠PRQ ≈ 116.2°`. The equalities remain true as angles between the two lines, which is the usual way to state them; the angle marks show which pairs match.

## Where the product comes from

The angle chain makes triangles `PRQ` and `PQS` [similar triangles](wiki:Similarity_(geometry)). Their matching sides give `PR / PQ = PQ / PS`, and multiplying through gives `PQ² = PR · PS`. The test checked this product over more than three thousand figures from a systematic grid and seeded random points; the largest relative error was below `10⁻⁸`. The applet refuses to draw when two of the three points are less than 2 units apart, and there is no circle at all when the three points lie on one line.

:::tip
Drag `P` until `Q` passes `A` or `B`, then tick "Show angle marks": pairs that matched before either stay equal or become supplementary, but the product `PQ² = PR · PS` never changes. A different solution to this problem was found by Vo Duc Dien.
:::
