---
game: This picture shows how the third side of a triangle is linked to the other two sides and the angle between them. There is nothing to win or lose.
howToPlay: Drag the points A, B and C, or focus a point and use the arrow keys. Choose Demonstration to see the two repeating patterns.
---

Drag a corner and everything changes, yet one equality never breaks: `c² = a² + b² − 2ab·cos(C)`. The Demonstration picture repeats the same triangle by stepping along `AB` and along its perpendicular, so you can see where every term in that formula lives.

## Two lattices, one step

Stepping repeatedly by `AB` and by the segment of the same length turned a quarter-turn at right angles to `AB` generates a [lattice](wiki:Lattice_(group)): every point reachable by whole-number steps in the two directions. The skewed picture draws that lattice plainly, as a square grid whose cells are squares of side `c = AB`, with the one at `A` highlighted. The straight picture repeats, at every lattice point, the same three pieces: the [square](wiki:Square_(geometry)) on `AC`, a [parallelogram](wiki:Parallelogram) on `BC` whose other side is `AC` turned a quarter-turn, and the square on `BC`. Both pictures use the same two steps, so their fundamental cells have the same area, `c²`.

## The three pieces

The squares contribute `b²` and `a²`, the areas of the squares on `AC` and `BC`. The parallelogram in the middle has area `ab·|cos(C)|`. When `C` is a right angle it collapses to a segment and the formula becomes `c² = a² + b²`, the Pythagorean theorem. When `C` is obtuse, `cos(C)` is negative, the term `−2ab·cos(C)` becomes positive, and the square on `AB` is larger than the other two squares together. This holds only while `A` and `B` stay apart: `AB` is the ruler for both lattices, and bringing the points together shrinks the whole pattern towards nothing.

## Why the correction is counted twice

Put `p = C − A` and `q = B − C`, so that `AB = p + q`. Then `c² = |p + q|² = a² + b² + 2p·q`, where the middle term is twice a [dot product](wiki:Dot_product). Since `p·q = −ab·cos(C)`, the correction is `−2ab·cos(C)`, exactly the [law of cosines](wiki:Law_of_cosines). Read with areas instead of vectors: the middle parallelogram has signed area `ab·cos(C)` — positive for an acute `C`, negative for an obtuse one — and `c² = a² + b² − 2·(signed area)`. One honest warning: the three central pieces do *not* by themselves fill the square on `AB`. Their areas add to `a² + b² + ab·|cos(C)|`, which equals `c²` only in special cases such as a right angle at `C`. The equality comes from the signed count, repeated over the lattice, not from three pieces fitting into one square.

## The four centres form a square

The triangle can be completed to a parallelogram `A-B-D-C` by adding the point `D = B + C − A`. Erect squares outwardly on its four sides and join their centres: the four dots in the Demonstration picture. Those centres always form a square (one of Théault's theorems), however the parallelogram is stretched, and dragging any corner keeps it square even while the parallelogram itself changes shape completely.

:::tip
Switch to Demonstration and drag C slowly across the line AB. Watch the angle pass through 90°, the middle parallelogram flatten to nothing, and the sign of the correction term flip.
:::
