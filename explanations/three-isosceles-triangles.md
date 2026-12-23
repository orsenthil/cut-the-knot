---
game: "Drag the three dots on the line or the peak above them and watch the green triangle's peak stay stuck on the same line. There is nothing to win or lose."
howToPlay: Drag any blue dot (or focus it and use the arrow keys) to slide A, B, C, move the whole line up and down, or raise and lower peak X. Tick the boxes to show names or equal-side hints, and press Reset to start again.
---

Place any three points `A`, `B`, `C` on a straight line and build two [isosceles triangles](wiki:Isosceles_triangle) `ABX` and `BCY` with the same apex angle and the same orientation. Now build a third isosceles triangle `XYZ` with that same apex angle on base `XY`, flipped to the opposite orientation. No matter where you put `A`, `B`, `C` or how tall you make `X`, the point `Z` always lands back on the line `ABC`.

## Writing triangles with complex numbers

Treat every point in the plane as a [complex number](wiki:Complex_number). Because `X` sits on the perpendicular bisector of `AB`, it can be written as a single complex linear combination of `A` and `B`:

> `X = (1 - c)A + cB`, where `c = 1/2 + k·i`

Here `k` is real and sets the height-to-base ratio (equivalently, the apex angle). The real part of `c` is `1/2` precisely because `|AX| = |BX|`. By the same construction on `BC`, and with the reversed order `Y, X` for the opposite orientation on `XY`:

> `Y = (1 - c)B + cC` &nbsp; and &nbsp; `Z = (1 - c)Y + cX`

## Why Z stays on the line

Substitute the formulas for `X` and `Y` into `Z`:

> `Z = c(1 - c)A + (c² + (1 - c)²)B + c(1 - c)C`

Now plug in `c = 1/2 + k·i` and `1 - c = 1/2 - k·i`. The imaginary parts cancel out completely:

> `c(1 - c) = 1/4 + k²` &nbsp; and &nbsp; `c² + (1 - c)² = 1/2 - 2k²`

All three weights are purely real, and they add up to `(1/4 + k²) + (1/2 - 2k²) + (1/4 + k²) = 1`. A real [affine combination](wiki:Affine_combination) of collinear points always lies on the same line, so `Z` is guaranteed to be [collinear](wiki:Collinearity) with `A`, `B`, and `C`. The logic test checked this over 750 configurations covering all orderings of `A, B, C` (including `A = C`) and tilted lines.

## A slip in the original page's remark, and what is true

The original cut-the-knot page remarks that formula (4) stays real even when `Re(c) ≠ 1/2`, and concludes that the theorem generalizes to arbitrary similar triangles. That algebraic remark is **false**: for `c = a + k·i`, `Im(c(1 - c)) = k(1 - 2a)` and `Im(c² + (1 - c)²) = 2k(2a - 1)`, which are non-zero whenever `a ≠ 1/2` and `k ≠ 0` (for instance, with `A = 0, B = 1, C = 3, c = 1/4 + i`, formula (4) gives `Im(Z) = 1/2`, off the line).

The geometric generalization credited to Nathan Bowler is nevertheless **true**. For a non-isosceles triangle, reversing orientation replaces `c` by its [complex conjugate](wiki:Complex_conjugate) `c̄`, giving `Z = (1 - c̄)X + c̄Y = |1 - c|²A + 2 Re(c̄(1 - c))B + |c|²C`. Those three weights are real and sum to 1 for *every* complex `c` (and when `Re(c) = 1/2`, `c̄ = 1 - c`, recovering the isosceles formula). Even more generally, for any `X'` on line `BX` and any `Y'` on line `BY`, `Z' = (1 - c̄)X' + c̄Y'` still lands on line `ABC` — confirmed by the logic test.

:::tip
Tick *Show hint* and drag `B` past `A` or `C`: one of the triangles flips to the other side of the line, yet `Z` stays locked on the dashed line the whole time.
:::
