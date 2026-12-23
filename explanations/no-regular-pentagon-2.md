---
game: Move three dots to build a lopsided five-sided shape whose crossing lines always split in the same special way.
howToPlay: Drag A, B and C, or focus one of them and use the arrow keys. Tick Show names to label the points, and press Reset to start again.
---

Only three points are free. The pentagon and every crossing inside it are forced by one rule: extend two sides of a parallelogram by the same golden factor. Yet no matter how crooked the starting triangle is, the same parallel lines and the same golden splits come back.

## Building the pentagon

Start with three points `A`, `B`, `C`. The fourth corner of the [parallelogram](wiki:Parallelogram) `ABCK` is `K = A + C &minus; B`. Put `D = A + &phi;(K &minus; A)` and `E = C + &phi;(K &minus; C)`, where `&phi; = (1 + &radic;5)/2 = 1.618...`, the [golden ratio](wiki:Golden_ratio). These are exactly the two extensions the applet makes. The five corners `A, B, C, D, E` form the pentagon; the logic test builds it from more than nine hundred triangles, including the applet's own starting positions.

## Diagonals parallel to sides

Because `D` lies on the line `AK`, the diagonal `AD` is parallel to the side `BC`; because `E` lies on `CK`, the diagonal `CE` is parallel to `AB`. The other three follow from the same factor `&phi;`: `BE || CD`, `AC || DE` and `BD || AE`. The logic test checked all five on every triangle. One line of the original page says `AC||AD`; that cannot be true, since both lines pass through `A`. It is a typo for `AC||DE`, which does hold.

## Where the golden ratio appears

On each diagonal, the two inner crossings sit at fractions `1/&phi;&sup2;` and `1/&phi;` of the way along it. The three pieces are therefore in the ratio `&phi;&sup2; : &phi; : &phi;&sup2;`, so each long piece is `&phi;` times the middle one and the whole diagonal is `&phi;` times either long piece. For example `AD/AK = AK/DK = DK/KL = DL/AL = &phi;`, and the same is true at `L, M, N, P` on the other diagonals. The page also names `CK/KE`, `BD/BM`, `BE/BL`, `BL/EL`, `DE/LM` and `EK/KM`; all were checked and all equal `&phi;`, not just at the start but across the whole grid and the random triangles. This is a [similar triangles](wiki:Similar_triangles) argument: the crosses make smaller copies of the same figure.

## Why the shape does not matter

Every step is a line crossing or a point on a line, so stretching, turning or shearing the first triangle leaves every fraction unchanged: the construction is an [affine transformation](wiki:Affine_transformation) of the same golden-ratio picture. That is why the pentagon can look long, thin or lopsided while the numbers in the readout stay at `1.6180`. The applet's optional "Show U, V, W, X, Y" flags are never switched on by its own controls; this page keeps the same five crossings in the core but shows the ten points of the pentagon and its inner crossings instead.

:::tip
Drag C until the starting triangle is almost flat, then watch what happens to the crossings. Which of the parallel lines survive?
:::
