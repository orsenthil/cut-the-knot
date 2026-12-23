---
game: Make right triangles whose three sides are all whole numbers.
howToPlay: Choose three numbers N, M and k. The triangle and its side lengths appear at once.
---

A [Pythagorean triple](wiki:Pythagorean_triple) is three whole numbers with `a² + b² = c²`, the sides of a right triangle: 3, 4, 5 or 5, 12, 13. The calculator makes them from three numbers you choose:

> `a = (N² − M²)k, b = 2NM·k, c = (N² + M²)k`

## Why it always works

Square and add: `(N² − M²)² + (2NM)² = N⁴ − 2N²M² + M⁴ + 4N²M² = N⁴ + 2N²M² + M⁴ = (N² + M²)²`, and multiplying all three sides by `k` keeps the equation. `N` must be bigger than `M` for `a` to be positive; if you make `M` as big as `N`, the calculator moves `N` up.

## Primitive triples

A triple is primitive when `a`, `b` and `c` have no common factor, like 3, 4, 5 (6, 8, 10 is not). With `k = 1` the triple is primitive exactly when `N` and `M` have no common factor and one of them is even; with `k &gt; 1`, `k` divides all three. These are [Euclid's formulas](wiki:Euclid's_formula), and every Pythagorean triple comes from them (sometimes with `a` and `b` swapped): the test found all 881 triples with `c ≤ 1000` among them, and 16 primitive ones with `c ≤ 100`.

:::tip
Keep `M = 1` and step `N` up from 2 with `k = 1`. When is the triple primitive? Now try `N − M = 1`: what do you notice about `c − b`?
:::
