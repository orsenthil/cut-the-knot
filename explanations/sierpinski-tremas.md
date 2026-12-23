---
game: Keep cutting the middle out of a triangle and watch the little triangles that are left.
howToPlay: Drag the three corner dots, choose how many steps and whether to colour them, and click a small triangle to read its address.
---

Keep cutting the middle out of every triangle and the picture gets stranger: there are fewer and fewer pieces covering less and less area, yet something is always left. This left-over set is the [Sierpinski gasket](wiki:Sierpinski_triangle), one of the first [fractals](wiki:Fractal) anyone meets.

## Halve, remove, repeat

Joining the midpoints splits a triangle into four equal small triangles of the same shape. Throw away the middle one and three stay; do it again to each of those and nine stay, then twenty-seven. After `k` steps there are `3^k` triangles, each with `4^-k` of the starting area, so the area left is `(3/4)^k` &mdash; a [geometric series](wiki:Geometric_series) that tends to `0`. The pieces removed have areas `1/4`, then `3/16`, then `9/64`, and so on: `1/4 + 3/16 + 9/64 + &hellip; = 1`. The first removed piece is `1/4` of the whole, and all of them together add back up to the whole triangle, exactly as the page says.

## Zero area, unbounded length

The area `(3/4)^k` tends to `0`, but the total perimeter of all the small triangles is `(3/2)^k` times the starting perimeter, which grows without bound. A set can have no area and still be infinitely long. Its [fractal dimension](wiki:Hausdorff_dimension) is `log 3 / log 2 &asymp; 1.585`, between a line's 1 and a plane's 2. In this it resembles the [Cantor set](wiki:Cantor_set) in one dimension.

## Addresses are paths, not a ruler

Number the three corners 1 (bottom left), 2 (bottom right) and 3 (top). Each step keeps one corner, halves the triangle, and appends that digit, so a small triangle's address is the string of corners you kept &mdash; the applet reveals it when you click. **One correction to a tempting reading of the page:** its list `11, 12, 21, 22` does run left to right along one bottom row, but the last digit is *not* a step to the right in general. Inside any one parent, 1 is the bottom-left child, 2 the bottom-right child, and 3 is the *top* child, as the [three shrinking maps](wiki:Iterated_function_system) show. So the three children of `31` named `311` and `312` are the two side-by-side bottom triangles, and `313` is the top triangle above them &mdash; horizontally between the other two rather than off to their right.

## Why the left-over set is not empty

Leave the removed *tremas* open and keep the remaining triangles closed: each `T_k` is [compact](wiki:Compact_space) and they sit one inside the next, so any finite bunch overlaps and so does the whole infinite family. **A second correction:** a triangle's centre (its centroid) is exactly the trema cut away at the next step, so it is *not* a point of the gasket. The points that survive are the corners and everything named by an endless address such as `11111&hellip;`; there is a whole continuum of them, just as the page says. The page is right that the gasket is not empty &mdash; but it is the corners, not the middles, that stay.

:::tip
Try 0 steps, then 8: count the little triangles, and watch the corners (addresses like `111&hellip;`) stay put while the middles vanish. Click a small triangle to read its address, then drag a corner and see the whole pattern move with it.
:::
