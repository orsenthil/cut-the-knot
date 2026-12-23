---
game: Pick two dots of a triangular grid and watch the grid split into equal coloured classes; there is nothing to win or lose.
howToPlay: Click one dot, then another (or Tab to a dot and press Enter). Change the size, or look at the table and the blocks.
---

The dots form the [triangular lattice](wiki:Triangular_lattice): every point `x&middot;u + y&middot;v`, where `u = (1, 0)` and `v` is `u` turned 60&deg;. Turning a point 60&deg; about another point keeps it on the lattice, so the dots have a product of their own. Two chosen dots span a small copy of that pattern inside the lattice, and the lattice falls apart into equal copies of it.

## A product of dots

A 60&deg; clockwise turn about the origin sends `u` to `u &minus; v` and `v` to `u`, so it is `f(x, y) = (x + y, &minus;x)`. Then `p * q`, &ldquo;`q` turned about `p`&rdquo;, is

> `p * q = p + f(q &minus; p) = (qx + qy &minus; py, px + py &minus; qx)`.

Every dot is its own product (`p * p = p`), and `q * (p * q) = p`, so `p`, `q` and `p * q` form an equilateral triangle. For two different dots `p * q` and `q * p` differ, so any pair of dots is in exactly two equilateral triangles. The product is not associative, but left multiplication is an automorphism: `(p * x) * (p * y) = p * (x * y)`. The logic test tries all of these on every pair in a box of the lattice.

## Cosets, and why a&sup2; + ab + b&sup2;

Pick `S1` and `S2`, and let `(a, b) = S2 &minus; S1` and `(&minus;b, a + b) = S1 * S2 &minus; S1`. These two vectors have the same length and 60&deg; between them, and adding either one walks a dot round its class: a [coset](wiki:Coset) of the [subgroup](wiki:Subgroup) `H` they span. The number of cosets is the area ratio `a(a + b) + b&sup2; = a&sup2; + ab + b&sup2;`, which is also the number of lattice points in the half-open parallelogram `r(a, b) + s(&minus;b, a + b)` with `0 &le; r, s &lt; 1`. Both statements on the original page are checked rather than copied.

The grid is only a window on the infinite lattice. When it is too small to hold every coset, the page says so (&ldquo;the grid is too small. Sorry.&rdquo;) and does not draw the table, because a table of only some cosets need not close up.

## The table is a Latin square

The product passes to the cosets, `(H + p) * (H + q) = H + (p * q)`, and that is well defined: any dot of a coset gives the same answer. Every row and column of the table is a permutation of the classes, so it is a [Latin square](wiki:Latin_square), and the diagonal is fixed (`p * p = p`). A set with a product whose rows and columns are permutations is a [quasigroup](wiki:Quasigroup); it usually has no identity.

The original page gives two examples. For `a = 2, b = 0` its table is reproduced exactly by the port's arithmetic. But its first example, `a = b = 1`, has a slip: it names the cosets `H`, `H + (1, 1)` and `H + (2, 2)`, and since `(1, 1)` and `(2, 2)` are both in `H`, those are not three cosets but one. The table it shows is still a fine Latin square of the quotient; only its labels should be `H`, `H + (1, 0)`, `H + (2, 0)`. The logic test checks that the table is the quotient's up to relabelling, and that the three labels are one coset.

## Blocks and the round robin

Each pair of different classes `p, q` gives a [block](wiki:Block_design) `{p, q, p * q}`. When 3 does not divide `a &minus; b` the product is anticommutative and each block comes from exactly three ordered pairs; then `v = a&sup2; + ab + b&sup2;`, `b = v(v &minus; 1)/3`, `r = v &minus; 1`, `k = 3` and `&lambda; = 2`, exactly as the page says. The blocks are then a [Mendelsohn triple system](wiki:Mendelsohn_design): every ordered pair appears once in a cyclic order, which is a round-robin schedule with the black pieces. The test checks all of this for every `(a, b)` with `3 &le; a&sup2; + ab + b&sup2; &le; 70`. The page's own example (`a = 2, b = 0`): `v = 4`, `b = 4`, `r = 3`, `k = 3`, `&lambda; = 2`, and its four blocks are exactly the design's. The `v` it lists, 4, 7, 13, 16, 19, 25 and 31, are all of this form.

:::tip
Set M = N = 6 and put the two dots side by side: count the colours. Then move the second dot one step and count again. Can you see why `a&sup2; + ab + b&sup2;` only depends on the difference?
:::
