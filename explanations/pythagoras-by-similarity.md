---
game: Move the corners of a right-angled triangle and watch three little houses change shape with it; there is nothing to win or lose.
howToPlay: "Drag A, B, C or the triangle's middle dot, or focus a dot and use the arrow keys (Shift for bigger steps). Press Show hint to see how the roof pieces fit, and Reset to put the triangle back."
---

Three houses built from one blueprint sit on the sides of a right triangle. Each house is a square living room with a right-triangle attic on its roof. Move a corner and every house changes size — yet the two smaller living rooms always add up to the big one. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythagorasBySimilarity.shtml) still embeds the Java applet this port follows; the page credits Alexander Givental with this "three little pigs" telling of Euclid's argument.

## One blueprint, three sizes

Let `a = |BC|` and `b = |CA|` be the two short sides and `c = |AB|` the long one. The angle at `C` is a [right angle](wiki:Right_triangle): `A` stays on `C`'s row and `B` in `C`'s column. Each attic is a right triangle whose roof corners have angles `&alpha;` and `90&deg; &minus; &alpha;`, where `&alpha;` is the angle at `B`. So the three attics are [similar triangles](wiki:Similar_triangles), and the three [squares](wiki:Square_(geometry)) are similar too. The applet builds them with quarter turns about the triangle's corners; this page draws those same vertices.

## The ratio that never changes

The page claims that for two similar triangles linked by a scaling, `Area(S)/Area(T) = Area(S')/Area(T')`: when a shape is scaled by `k`, its [area](wiki:Area) grows by `k&sup2;`, and the same factor applies to both members of the pair. Here an attic on a side of length `s` has area `m&middot;s&sup2;` with `m = sin(2&alpha;)/4`, while its living room has area `s&sup2;`. Therefore

> `living room / attic = 1/m = 4/sin(2&alpha;)`

is the same number for all three houses. The logic test checked this and the common factor `m` on a 144-triangle lattice sweep plus 4,000 random right triangles: every difference stayed below `1e-8`.

## Why the big house holds the two small ones

Drop the [altitude](wiki:Altitude_(triangle)) from `C` to `AB`. It cuts the big triangle into two smaller copies of itself, so their areas add: `E_a + E_b = E_c`. Because each attic area is `m` times the square of its own side, multiplying by that one factor gives `m&middot;a&sup2; + m&middot;b&sup2; = m&middot;c&sup2;`, and dividing by `m` gives the [Pythagorean theorem](wiki:Pythagorean_theorem) `a&sup2; + b&sup2; = c&sup2;`. Show hint draws the very same cut inside the big roof: its two pieces have the areas of the red and yellow attics. The test checked both sums and both splits on every sampled triangle, with error below `1e-8`.

## The page's other claims, checked

The page's perimeter puzzle asks for the second small triangle when one small perimeter is `2` and the whole one `10`. Areas go as the squares of perimeters, so `4 + X = 100` and the answer is `&radic;96 = 4&radic;6`; the test confirms it exactly. Its quotation of [Euclid](wiki:Euclid) V.16, `A/B = C/D &rArr; A/C = B/D`, also held on 500 random quadruples. The "only right triangles split into two smaller copies of themselves" statement was tested on 1,500 non-right triangles, with no counterexample found; that is a sample check, not a proof.

Two faithful quirks: `Compute` stops drawing the houses when either short side is under two pixels (the status line says so), and the applet's about-string still calls itself "Pairs of incricles in a quadrilateral", a leftover from a sibling applet. The applet has only the Show hint checkbox, no keyboard input and no Reset button; the Reset here restores its exact starting points and keeps the hint setting. A harmless difference: the applet rounds its filled polygons to whole pixels, while the SVG keeps exact coordinates.

:::tip
Turn on Show hint and drag `C` until one leg is very short: watch the two roof pieces change size but still fill the blue attic, right up to the two-pixel cut-off.
:::
