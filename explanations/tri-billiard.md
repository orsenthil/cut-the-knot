---
game: A ball rolls inside a triangle and bounces off the sides like a billiard ball. Watch where it goes, and look for starting spots where it comes back home and goes round again.
howToPlay: Drag the big dots to change the triangle, or drag the small dot on the bottom side to choose where the ball starts. You can also click a dot and use the arrow keys.
---

A ball leaves a point of side `AB` in a very particular direction: parallel to a side of the [orthic triangle](wiki:Orthic_triangle), the triangle joining the feet of the three [altitudes](wiki:Altitude_(triangle)). Then it simply bounces, as in [mathematical billiards](wiki:Mathematical_billiard), and the surprise is how often the path closes up.

## The direction of the first leg

Call the corners `A, B, C` and let `F<sub>A</sub>, F<sub>B</sub>, F<sub>C</sub>` be the feet of the altitudes from them. The ball starts on `AB`, so the first leg runs parallel to `F<sub>C</sub>F<sub>A</sub>`. Triangle `BF<sub>C</sub>F<sub>A</sub>` is similar to `BCA`, so that line meets the sides at angles equal to the triangle's own angles `A` and `C`. A bounce keeps the angle between the path and the side (angle of incidence equals angle of reflection), so the path keeps meeting sides at angles built from the triangle's three angles. The logic test confirmed it: in every six-leg path of the acute triangles tried, each leg met its side at exactly `A`, `B` or `C`.

## Acute triangles: six legs

The page says that for some starting points in an acute triangle the ball returns to its start after six legs and then repeats the trip. That is true: every acute triangle tried (hundreds, in every position of the corners) had such starting points, each time a hexagon that repeats leg for leg. It is **not** true for every starting point: some paths wander on and never close (the test finds closed paths of 14, 18, 30 and more legs too; apart from the special start below, none is shorter than 6). Try sliding the blue dot along the side with *Stop at beginning* on and watch where the path closes.

## Obtuse triangles: what the search found

The page promises an inscribed 18-gon, some 9-gons and, with luck, a heptagon in obtuse triangles. A search over more than 20,000 starting points in a grid of obtuse triangles found closed paths of **18** legs and, more often, of **14** legs, but no closed path of 9 or of 7 legs, and none of 6. So the 18-gon is real; the 9-gons and the heptagon did not turn up, and may need a very special triangle that a grid would not hit.

## When the ball stops

As in the applet, the path has at most the number of legs you set (1 to 100). By default it also stops when the ball reaches a point it has been at before, with places compared two pixels at a time, since from there it would only repeat itself. With *Stop at beginning* the ball ignores such revisits and stops only when it is back within three pixels of its start. A path is exact reflection geometry, so tiny rounding differences grow quickly near a corner: after many legs the picture is only a good approximation.

:::tip
Start with the default triangle and press *Show orthic triangle*. Slide the start dot to the foot of the altitude on side `AB`: the path becomes the three-legged orbit that runs round the orthic triangle itself. Then drag corner `C` down until the triangle turns obtuse and see how the paths change.
:::
