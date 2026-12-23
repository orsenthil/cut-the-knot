---
game: Drag the corners of a four-sided shape and watch four new points make another four-sided shape with matching sides; there is nothing to win or lose.
howToPlay: Drag a corner dot, or focus it and press the arrow keys (Shift for bigger steps). You can also drag inside the shape to move it all, and press the buttons to show names or the new outline.
---

Put three corners of an equilateral triangle on each side of any four-sided shape, turning the first and third one way and the second and fourth the other. The four new tips always form a [parallelogram](wiki:Parallelogram). The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParaFromTri.shtml) still embeds the Java applet this port follows.

## The claim, and how far it was checked

The page says that on an arbitrary [quadrilateral](wiki:Quadrilateral) `ABCD`, [equilateral triangles](wiki:Equilateral_triangle) `ABP`, `BCQ`, `CDR`, `DAS` with alternating orientations make `PQRS` a parallelogram. It adds that Yaglom's convexity requirement is unnecessary: the theorem also holds when the four sides cross. The logic test tried all 390,625 quadrilaterals whose corners sit on a five-by-five lattice, plus 6,000 random ones (hundreds of them self-intersecting), and measured `|P + R − Q − S|` against the size of the picture. Every error stayed below `1e-9` board units. The page's claims held; none needed correcting.

## Four rotations that bring A home

Write `(M, θ)` for a [rotation](wiki:Rotation_(mathematics)) about `M` through `θ`, and look at `T<sub>P</sub> = (P, 60°)`, `T<sub>Q</sub> = (Q, −60°)`, `T<sub>R</sub> = (R, 60°)`, `T<sub>S</sub> = (S, −60°)`. Because each triangle is equilateral, `T<sub>P</sub>` sends `A` to `B`, then `T<sub>Q</sub>` sends `B` to `C`, and so on back to `A`. The four angles add to zero, so their sum is a [translation](wiki:Translation_(geometry)); a translation with a fixed point moves nothing at all. The test checked each leg of this chain and the whole composition on sample points.

## Why the opposite sides match

The sum of the first two rotations moves every point by the same vector. It sends `P` to a point `P′` with `PQP′` equilateral; the last two send `R` to `R′` with `RSR′` equilateral. Since the two translations cancel, `PP′` and `RR′` are equal and opposite, and the same is true of `PQ` and `RS`: equal length, parallel, pointing opposite ways. That is exactly a parallelogram.

There is a short calculation behind it. Let `ω` be a 60° turn, so `ω + ω̄ = 1`. Then `P = A + ω(B − A)`, `Q = B + ω̄(C − B)`, `R = C + ω(D − C)` and `S = D + ω̄(A − D)`. Adding the first and third and comparing with the second and fourth gives `P + R = Q + S` for every choice of `A, B, C, D` — the diagonals share a midpoint. The page's rotations and this [complex-number](wiki:Complex_number) shorthand say the same thing in two ways.

## Small faithful details

The applet's four blue tips are drawn but cannot be dragged: once you move a red corner they are rebuilt from that corner's side. Clicking inside the four-sided shape drags all four red corners together, which is why the whole picture slides here too. The applet has two checkboxes, "names" and "parallelogram", both off at the start; it has no reset, so the New quadrilateral button added here only restores the opening corners and leaves your display choices alone. Its green triangle sides and pink outline become thin lines coloured from the site's palette.

:::tip
Turn on names and the parallelogram, then drag corner `C` across `A` until the quadrilateral crosses itself. The four tips still form a parallelogram — the crossing changes nothing.
:::
