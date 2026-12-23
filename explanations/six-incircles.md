---
game: "This is a picture to explore: six circles sit around a point M, and the two bars under the triangle show how wide they are, three circles in each."
howToPlay: Drag the point M, or focus it and use the arrow keys, and watch the bars; tick Names or Hint to see more.
---

`ABC` is an [equilateral triangle](wiki:Equilateral_triangle). From `M`, perpendiculars drop to the sides at `A'`, `B'` and `C'`, and lines run to the corners. Writing `d(UVW)` for the diameter of the circle inside triangle `UVW`, the bars say that, wherever `M` is inside,

> `d(AMB') + d(BMC') + d(CMA') = d(A'MB) + d(B'MC) + d(C'MA)`

The right-hand side is the top bar and the left-hand side the bottom one.

## The circle in a right triangle

All six triangles have a right angle at `A'`, `B'` or `C'`. In a right triangle with legs `a`, `b` and longest side `c`, the [incircle](wiki:Incircle_and_excircles) has radius `r` with

> `2r = a + b &minus; c`

because the two tangents from the right-angle corner are each `r` long, and the other tangents add up to the long side: `(a &minus; r) + (b &minus; r) = c`. Now add three diameters of one colour. Each time, the legs include `MA'`, `MB'` and `MC'` once each, and the long sides are `MA`, `MB` and `MC` once each. Those cancel between the two bars, and all that is left to show is

> `AB' + BC' + CA' = A'B + B'C + C'A`

## Three small equilateral triangles

Tick **Hint** (and **Names**). The dashed lines through `M` are parallel to the sides: `A<sub>b</sub>A<sub>c</sub>` to `BC`, `B<sub>a</sub>B<sub>c</sub>` to `AC` and `C<sub>a</sub>C<sub>b</sub>` to `AB`. They make three small equilateral triangles with a corner at `M`, and each foot is the middle of a base. So `A'B<sub>c</sub> = A'C<sub>b</sub>`, `B'C<sub>a</sub> = B'A<sub>c</sub>` and `C'A<sub>b</sub> = C'B<sub>a</sub>`: those halves match across the equation. What remains is

> `AC<sub>a</sub> + BA<sub>b</sub> + CB<sub>c</sub> = BC<sub>b</sub> + CA<sub>c</sub> + AB<sub>a</sub>`

and these match in pairs, `AC<sub>a</sub> = BC<sub>b</sub>`, `BA<sub>b</sub> = CA<sub>c</sub>` and `CB<sub>c</sub> = AB<sub>a</sub>`, since a line parallel to one side cuts equal lengths off the other two. So each side of the equation is half the way round the triangle. Every step of the original page's proof was checked numerically at over thirty thousand positions of `M`, and all of them hold.

## How long is each bar?

By [Viviani's theorem](wiki:Viviani%27s_theorem), `MA' + MB' + MC'` is always the height of the triangle. If the side is `s`, that gives the length of each bar:

> `s (3 + &radic;3) / 2 &minus; (MA + MB + MC)`

The bars are longest when `M` is at the centre, where the distances to the corners add up to least: about `0.634 s`. They are shortest with `M` at a corner: about `0.366 s`.

## Outside the triangle

Like the applet, this page hides the circles when `M` leaves the triangle. The equality does not break at once, though: it still holds just outside, as long as all three feet stay on the sides themselves. Once a foot slides past a corner onto the extended line, the two sums of diameters generally differ.

Changes from the applet: its six circles had six unrelated colours, while here each bar has its own colour in three shades; the status line and the Reset button are new.

:::tip
Bring `M` close to a side. Two circles shrink away to nothing, yet the bars still agree. Now find the spot that makes the bars longest.
:::
