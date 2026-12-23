---
game: "This is a picture, not a game: eight marked points divide the sides of a four-sided shape, and joining each neighbouring pair makes a shape inside."
howToPlay: "Drag a corner to change the shape, or slide a marked point along its side — all eight move together. Try to split every side into three equal parts, where the inside shape's centre lands on the shape's balance point."
---

Put two marked points on every side of a quadrilateral ABCD, a fraction `T` of the way in from each end — all eight points share the same `T`, so sliding one slides them all. Join the pair next to each corner. The four joining lines always enclose a [parallelogram](wiki:Parallelogram). Where is its centre? Putting the marked points at the thirds, `T = 1/3`, puts it on the quadrilateral's balance point. Here is why.

## The neighbours make a parallelogram

The point next to A on side AB sits a fraction `T` of the way from A towards B, and the point next to A on side AD sits the same fraction `T` from A towards D. The segment joining them therefore runs in the direction `T(B − D)`: it is parallel to the diagonal BD. The pair next to C gives the same direction, so those two joining lines are parallel. Likewise the lines at B and D run parallel to the other diagonal, AC. Two pairs of parallel lines enclose a parallelogram, whenever the diagonals themselves are not parallel — the same trick as in [Varignon's theorem](wiki:Varignon%27s_theorem), where the fractions are halves instead of `T`.

## Two lines through the triangle centres

Each group of three corners makes a triangle. Let M, N, P, Q be the [centroids](wiki:Centroid) of triangles ACD, ABC, BCD and ABD — the points where each triangle's [medians](wiki:Median_(geometry)) meet, shown as the red dots. The line MN runs parallel to BD and PQ runs parallel to AC, since for example `M − N = (D − B)/3`.

Call the crossing of MN and PQ the point G. It is the quadrilateral's [barycenter](wiki:Barycenter): split ABCD by the diagonal AC into triangles ABC and CDA, and the whole piece balances at the area-weighted average of the two triangle centroids, so G lies on MN; split it by BD instead and G lies on PQ. For a quadrilateral that does not cross itself, G is the ordinary centre of gravity of the flat piece of material — the point where it would balance on a needle.

## Exactly at the thirds

As `T` changes, each of the four joining lines slides parallel to itself, so the inner parallelogram's centre travels along a straight line at a constant rate. Two of its positions are easy to name. At `T = 1/2` the marked points are the side midpoints and the centre is the corner mean `K = (A + B + C + D)/4`, as in Varignon's figure. At `T = 1/3` the centre is G itself: it lies midway between opposite sides of the inner parallelogram, and at the thirds those two midway lines are exactly MN and PQ, so the centre is their crossing.

> `centre(T) = G + (6T − 2)(K − G)`

So in general the centre equals the balance point only at the thirds, `T = 1/3`. The one exception is built into the formula: whenever `G = K` already — for a parallelogram ABCD, whose balance point is its centre — the two points coincide at every setting.

## Dented and crossed quadrilaterals

A dented (concave) quadrilateral needs no extra care: signed areas and ordinary areas agree for a simple shape, so its balance point is still G and the thirds still work. For a crossed, bow-tie quadrilateral the same intersection identity survives — at the thirds the inner centre and the crossing of MN and PQ still coincide — but that point is a *signed* balance point: the signed-area (or [shoelace](wiki:Shoelace_formula)) counting gives one lobe a negative weight. The actual two-lobed piece balances where both lobes count positively, which is a different point, and the signed point can even fall outside the drawing. So the needle-balancing wording holds only when the quadrilateral does not cross itself. If the diagonals AC and BD are parallel, everything collapses at once: MN and PQ are parallel too, the four joining lines enclose nothing, and there is no centre to meet.

:::tip
Stretch ABCD into a parallelogram and watch the green centre stay on the balance point at every slider setting. Then drag one corner across the opposite side so the shape crosses itself, set the slider to the thirds, and look for where the centre has gone.
:::
