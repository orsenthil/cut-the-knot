---
game: Build a rectangle on each side of a triangle, join corners to opposite corners, and watch a hexagon appear in the middle.
howToPlay: Drag A, B or C, or focus one and press the arrow keys. Move the slider to change the rectangles, and tick the Fact boxes to test what stays the same.
---

Build a rectangle on each side of a triangle, in the same rotational direction all the way round. Join every vertex to the two far corners of the opposite rectangles. Six lines meet the sides in six points, and those points are the corners of a hexagon with hidden habits: some of its sides point in step with lines it is not joined to, two triangles made from its corners always match in area, and two triples of midpoint lines always meet in a single point. In 2012 Vladimir Nikolin reported these habits for the classical picture, where the rectangles are squares &mdash; the [Vecten configuration](wiki:Vecten_point).

## Building the six points

Call the rectangle on `BC` by its two new corners `A<sub>b</sub>` (next to `B`) and `A<sub>c</sub>` (next to `C`), the one on `CA` by `B<sub>a</sub>` and `B<sub>c</sub>`, and the one on `AB` by `C<sub>a</sub>` and `C<sub>b</sub>`. Each rectangle has height `k` times its side, so `k = 1` gives squares and the slider's `k` runs from `0` to `2`. The lines `AA<sub>c</sub>` and `AA<sub>b</sub>` meet the line through `BC` at `X<sub>c</sub>` and `Y<sub>b</sub>`; the lines from `B` meet the line through `CA` at `X<sub>a</sub>` and `Y<sub>c</sub>`; and the lines from `C` meet the line through `AB` at `X<sub>b</sub>` and `Y<sub>a</sub>`. Together they make the hexagon `X<sub>a</sub>Y<sub>a</sub>X<sub>b</sub>Y<sub>b</sub>X<sub>c</sub>Y<sub>c</sub>`. Say &ldquo;line through a side&rdquo; rather than just &ldquo;side&rdquo;: for an obtuse triangle, or a tall rectangle, a point can fall on the extension beyond the segment.

## Why three pairs of lines are parallel

Put vectors `u = B &minus; A` and `v = C &minus; A`, and write `&Delta;` for the signed quantity `u<sub>x</sub>v<sub>y</sub> &minus; u<sub>y</sub>v<sub>x</sub>` &mdash; twice the signed area of the triangle. A rectangle corner is its endpoint plus `k` times a quarter-turn of the side. Writing a point on `AB` as a fraction of `u` and imposing that it lies on the line from `C` to a rectangle corner (a cross product equal to zero) gives the two fractions on that side:

> `AY<sub>a</sub>/AB = k(u&middot;v)/(&Delta; + k|u|&sup2;)` &nbsp;and&nbsp; `AX<sub>b</sub>/AB = (&Delta; + k(u&middot;v))/(&Delta; + k|u|&sup2;)`.

The same calculation on `AC` gives `AX<sub>a</sub>/AC = k(u&middot;v)/(&Delta; + k|v|&sup2;)` and `AY<sub>c</sub>/AC = (&Delta; + k(u&middot;v))/(&Delta; + k|v|&sup2;)`. Divide one fraction by its partner on each side and the denominators cancel:

> `AY<sub>a</sub>/AX<sub>b</sub> = AX<sub>a</sub>/AY<sub>c</sub> = k(u&middot;v)/(&Delta; + k(u&middot;v))`.

So the segments `X<sub>a</sub>Y<sub>a</sub>` and `X<sub>b</sub>Y<sub>c</sub>` cut the two rays `AB` and `AC` from `A` in the same ratio, and by the [basic proportionality theorem](wiki:Basic_proportionality_theorem) they are [parallel](wiki:Parallel_(geometry)). Repeating the calculation at `B` and at `C` gives the other two pairs: `X<sub>b</sub>Y<sub>b</sub>` is parallel to `X<sub>c</sub>Y<sub>a</sub>`, and `X<sub>c</sub>Y<sub>c</sub>` is parallel to `X<sub>a</sub>Y<sub>b</sub>`. Notice what the proof used: one common `k` for all three rectangles. Give the rectangles three different ratios and the two ratios above no longer match, so the parallels generally disappear.

## Equal areas, and two meeting points

Triangles `X<sub>a</sub>X<sub>b</sub>X<sub>c</sub>` and `Y<sub>a</sub>Y<sub>b</sub>Y<sub>c</sub>` always have equal signed area. One way to see it is to measure where the six points sit along their sides. If points on `BC`, `CA`, `AB` sit at fractions `u`, `v`, `w` of the way from `B`, `C`, `A`, expanding a [determinant](wiki:Shoelace_formula) gives the signed area ratio `1 &minus; (u+v+w) + (uv+vw+wu)`. Substituting the fractions from the previous section &mdash; and their cyclic copies at `B` and `C` &mdash; the two triangles give the same expression, so their areas match for every triangle shape and every common ratio `k`.

Now take midpoints: `M<sub>a</sub>` of `BC` (and `M<sub>b</sub>`, `M<sub>c</sub>`), `N<sub>a</sub>` of `X<sub>a</sub>Y<sub>a</sub>` (and `N<sub>b</sub>`, `N<sub>c</sub>`), and `L<sub>a</sub>` of `X<sub>c</sub>Y<sub>b</sub>` (and `L<sub>b</sub>`, `L<sub>c</sub>`). The three lines `N<sub>a</sub>M<sub>a</sub>`, `N<sub>b</sub>M<sub>b</sub>`, `N<sub>c</sub>M<sub>c</sub>` pass through one point, and so do the three lines `N<sub>a</sub>L<sub>a</sub>`, `N<sub>b</sub>L<sub>b</sub>`, `N<sub>c</sub>L<sub>c</sub>` &mdash; two separate [concurrency](wiki:Ceva%27s_theorem) facts, in the spirit of Ceva's theorem. In coordinates based at `A`, a midpoint's coordinates are just averages of the fractions above, and the three line equations have determinant zero: substituting the fractions makes all the `&Delta;`, dot-product and `k` terms cancel identically, for both triples at once. Tick Fact 2 and Fact 3 and drag: the green lines still meet in one place, and so do the red ones &mdash; just not the same place.

## Squares, rectangles, and the positions to avoid

Nothing in the algebra cared that `k = 1`: squares are only the rectangle ratio where the height equals the side. That is why the habits survive when all three squares are stretched into similar rectangles of any ratio `k &gt; 0`, built in the same rotational direction. Two cautions keep the statements honest. First, the triangle must be a genuine triangle: flatten it and there is nothing to build on. Second, each joining line must actually meet its side line, which is exactly the condition that denominators like `&Delta; + k|u|&sup2;` are not zero. For special positions a line can be parallel to its side, and then that hexagon point is missing altogether &mdash; drag a corner and it returns. At a right angle the picture degenerates in a gentler way: if the angle at `B` is a right angle, both neighbouring hexagon points land on `B` itself for every `k`, so one side of the hexagon shrinks to a point. And at `k = 0` the rectangles collapse onto the sides and the hexagon onto the vertices. Inside those limits, the parallels, the equal areas and the two meeting points hold without exception.

:::tip
Try this: make the triangle very flat, then turn on Fact 1 and watch the parallel pairs stay parallel even as the hexagon stretches into a sliver. Then slide `k` towards `0` and guess where the two concurrency points go as the rectangles flatten.
:::
