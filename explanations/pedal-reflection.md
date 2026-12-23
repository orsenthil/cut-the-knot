---
game: A dot on a side of a triangle sends six lines around it, each one parallel to a side of the small triangle made by the three heights, and the sixth line ends where the first began.
howToPlay: Drag the three corners or the dot on a side. Tick the boxes to show the small triangle and the height lines.
---

Drag the dot along its side, or drag a corner: the red path closes every time. The original page is cut-the-knot's "Hexagon Parallel to Orthic Triangle", and its one sentence is the whole puzzle: the sixth leg of the broken line ends at the starting point.

## The three feet

Drop a perpendicular from each corner of `ABC` to the opposite side. The three lines are the altitudes and they meet in one point, the [orthocenter](wiki:Orthocenter). Their feet are called `Ha` on `BC`, `Hb` on `CA` and `Hc` on `AB`, and the triangle they form is the [orthic triangle](wiki:Orthic_triangle). It is also the [pedal triangle](wiki:Pedal_triangle) of the orthocenter: the triangle of the feet of the perpendiculars from one point. In an acute triangle all three feet lie on the sides, which is why the page asks for one; in an obtuse triangle they fall outside, and the picture still works.

## Six lines that close

Start at `P` on `AB`. Draw a line parallel to `HcHa` until it meets `BC`, then one parallel to `HaHb` until it meets `CA`, then one parallel to `HbHc` until it meets `AB`, and then the same three directions again. The page's claim is that the sixth leg ends exactly at `P`. The logic test checked it on a grid of exact triangles and on thousands of random ones, with the worst gap around `10<sup>-8</sup>` of the board (rounding only), and it also holds for obtuse triangles and for every starting point on the side. Starting near the foot of the altitude, as the page suggests, only keeps the drawing tidy.

## Unfolding the triangle

The page's own proof uses the mirror property of the orthic triangle: each of its sides makes equal angles with two sides of `ABC`. For example, the angle between `HcHa` and `AB` is the angle `C`, and the angle between `HcHa` and `BC` is the angle `A`. Because of that, reflecting `ABC` five times in successive sides (the trick behind Schwarz's solution of [Fagnano's problem](wiki:Fagnano%27s_problem)) straightens the six legs into one line, from `P` to its image after the five reflections. Fold the line back up and the sixth leg lands on `P`.

## The map with slope -1

Here is the same fact in one line. The first three legs define a map `T` of the line `AB` to itself. Start at `Hc` and the path simply runs around the orthic triangle, `Hc` to `Ha` to `Hb` and back to `Hc`, so `T` fixes `Hc`. Each leg changes lengths along its two sides by a ratio of sines: `sin C / sin A`, then `sin A / sin B`, then `sin B / sin C`. The three multiply to `1` in size, and `T` is certainly not the identity, so its slope is `-1`. But every map `x &rarr; -x + b` is its own inverse: `T(T(P)) = P`. The second three legs undo the first three, and the hexagon closes. The test checked the slope is `-1` and that `Hc` is the fixed point, on thousands of random triangles.

:::tip
Drag a corner far away and watch the red path: even when it wanders outside the triangle, the last leg still lands on the dot. Then tick "Show orthic triangle" and put the dot on top of `Hc`: the hexagon folds up into the orthic triangle, walked twice.
:::
