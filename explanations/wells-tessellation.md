---
game: A rhombus flexes on its hinges, with a hexagon and triangles fixed to its sides, and copies of the group repeat across the plane.
howToPlay: Drag A, B or C with a mouse or finger, or focus a dot and use the arrow keys. Change the layers and colours, or press Make it a square to see the special case.
---

One rhombus flexes, and stiff shapes ride on its sides. As it flexes, the whole repeating pattern flexes with it &mdash; and the empty holes between the stiff shapes flex too. When the rhombus is exactly a square, the holes become squares as well and the pattern turns into a famous semiregular tiling.

## A rhombus that keeps its side length

Drag A, B or C. The fourth corner is placed so that ABCD is a [parallelogram](wiki:Parallelogram): `D = A + C &minus; B`. The drags are not free, though: A stays on the circle about B through C, C stays on the circle about B through A, and B stays on the perpendicular bisector of A&ndash;C, so B is always equally far from A and C. Starting with equal sides, this keeps `|A&minus;B| = |B&minus;C|`, and the parallelogram then gives `|C&minus;D| = |A&minus;B|` and `|D&minus;A| = |B&minus;C|`. All four sides are equal: ABCD is a [rhombus](wiki:Rhombus) of some side length `s`. Its opposite angles are equal and its neighbouring angles add to 180&deg;, so one flexing angle `&phi;` (the angle at A) fixes them all: `&phi;`, `180&deg; &minus; &phi;`, `&phi;`, `180&deg; &minus; &phi;`. Dragging A or C around B keeps `s` fixed; sliding B along its line changes `s`, so the whole pattern also grows or shrinks.

## Stiff shapes on the sides

On side A&ndash;D sits a [hexagon](wiki:Hexagon) built by turning the side through 120&deg; again and again: each new side has length `s` and each corner turns by 120&deg;, so the hexagon is regular. On sides B&ndash;A and D&ndash;C sit [equilateral triangles](wiki:Equilateral_triangle), built by turning a side through 60&deg;, so all their sides are `s` and all their angles are 60&deg;. The turns are signed so the shapes always sit outside the rhombus, whichever way it faces. One group on its own therefore has one hexagon and two triangles. In the full repeating pattern a neighbouring copy's hexagon lies along side B&ndash;C, so between them the copies put hexagons on both sides of the A&ndash;D / B&ndash;C pair and triangles on both sides of the B&ndash;A / D&ndash;C pair.

## Why the copies fit, and why the holes are rhombi

Let `V` be the vector from the hexagon's first turned corner to the apex of the triangle on B&ndash;A, and let `Vr` be `V` turned through 60&deg;. Translating the whole group by every `a&middot;V + b&middot;Vr` repeats it across the plane; the Layers control draws the copies with `a` and `b` from `&minus;N` to `N`, which is `(2N + 1)&sup2;` copies (and none at all when `N = 0`, leaving only the rhombus outline). One repeating cell has area `|V|&sup2; sin 60&deg; = s&sup2;(3 sin &phi; + 2&radic;3)`. The rhombus, hexagon and two triangles inside it cover `s&sup2;(sin &phi; + 2&radic;3)` of that. The rest is exactly `2s&sup2; sin &phi;` &mdash; two rhombus areas &mdash; and indeed the holes are two more rhombi of side `s`, with angles `&phi;` and `180&deg; &minus; &phi;`, tucked between the hexagon and the triangles. Counting those hole rhombi, each repeating cell contains three rhombi, one hexagon and two triangles, covering the plane with no overlaps and no gaps, and they all flex together.

## When the rhombus becomes a square

At `&phi; = 90&deg;` every rhombus angle is a right angle, and the two hole rhombi are squares too. Around corner A the faces now meet in the order triangle (60&deg;), square (90&deg;), hexagon (120&deg;), square (90&deg;): `60&deg; + 90&deg; + 120&deg; + 90&deg; = 360&deg;`. That is the semiregular tiling with vertex configuration 3.4.6.4 &mdash; Steinhaus tessellation #81 &mdash; made only of equilateral triangles, squares and regular hexagons, every [tessellation](wiki:Tessellation) vertex alike. This tidy form holds only at exactly `&phi; = 90&deg;`: flex the rhombus either way and the squares open back into rhombi (including the holes), while the hexagons and triangles stay rigid and regular.

:::tip
Press Make it a square and look along a row of hexagon edges. Then drag A a little: the hexagons and triangles do not change shape at all, but every rhombus &mdash; including the empty holes &mdash; tilts, and the long seams of the pattern seem to wobble.
:::
