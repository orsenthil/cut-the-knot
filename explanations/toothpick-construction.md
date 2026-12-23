---
game: Slide the marked point `C` along the starting toothpick `AB` and watch sixteen equal toothpicks build a right angle and the green square `BAKL`. There is nothing to win or lose.
howToPlay: Drag `C` left or right, or focus it and use the Left and Right arrow keys. Tick **names** or **hint** to show point labels and equal-length marks, or press Reset.
---

If you only place identical toothpicks end-to-end, every vertex you reach lies on a triangular lattice, so you can never build a right angle or a square. Simply marking *one* point `C` on the first toothpick `AB` breaks out of that lattice completely: using only equal-length toothpicks, you can construct a right angle, a square, and in fact every point constructible with [straightedge and compass](wiki:Straightedge_and_compass_construction) (G. E. Martin, *Geometric Constructions*, Chapter 8).

## Step by step through the alphabet

Every point is named in the order it is built, using toothpicks all of the same length `R = AB`:

First place two pairs of toothpicks from `A` and `C` so they meet above `AB` at `D` and below `AB` at `E`. Because `AD = CD = AE = CE = R`, triangles `ACD` and `ACE` are congruent isosceles triangles, so `&ang;CAD = &ang;CAE`; call this angle `&alpha;`. Next, build three [equilateral triangles](wiki:Equilateral_triangle) `AEF`, `AFG`, and `AGH` in turn around `A`. Each adds `60&deg;`, so the three together turn by `180&deg;` and `E&ndash;A&ndash;H` is a straight line segment. Finally, build one more equilateral triangle `ADI` on the same rotational side, and mark `J` where toothpicks `GH` and `DI` cross.

## Why J always sits directly above A

Since `E&ndash;A&ndash;H` is a straight line and `&ang;BAE = &alpha;` (for `C` on `AB`), the angle from `AB` to `AH` is:

> `&ang;BAH = 180&deg; &minus; &alpha;` &nbsp; while &nbsp; `&ang;BAD = &alpha;`

That makes `AH` and `AD` exact mirror images across the line perpendicular to `AB` at `A` (each makes an angle of `90&deg; &minus; &alpha;` with that perpendicular). Because `G` is `60&deg;` clockwise from `H` around `A` and `I` is `60&deg;` counterclockwise from `D` around `A`, the points `G` and `I` are mirror images across that exact same perpendicular too. Therefore toothpicks `GH` and `DI` are reflections of each other across the perpendicular at `A`, so their intersection `J` must lie on that perpendicular:

> `&ang;BAJ = 90&deg;` &nbsp; for every position of `C`

(Note: the original cut-the-knot page has a small typo writing &ldquo;angle `BAI` is right&rdquo; before its own proof shows `&ang;BAJ = &ang;KAB = 90&deg;`; in fact `&ang;BAI = 60&deg; + &alpha;` lies between `120&deg;` and `150&deg;` for `C` on `AB`.)

## Finishing the square and special positions of C

For any `C` strictly between `A` and `B`, angle `&alpha;` lies in `(60&deg;, 90&deg;)`, so `J` lands strictly on toothpicks `GH` and `DI` at distance `(R&radic;3 / 2) / cos(60&deg; &minus; &alpha;) &isin; (0.866R, R)` above `A`. You can therefore lay toothpick `AK` starting at `A` and resting right over `J`, guaranteeing `&ang;KAB = 90&deg;`. Two last toothpicks from `B` and `K` meet at `L` to close the square `BAKL`.

Why must `C` be distinct from both `A` and `B`? At `C = A`, the circles around `A` and `C` coincide. At `C = B`, `&alpha; = 60&deg;` makes `G = D` and `I = H`, so toothpicks `GH` and `DI` collapse onto the same horizontal line and no longer single out a unique point `J`. Drag `C` past `B` or left of `A` and the mirror symmetry still keeps `J` on the perpendicular line `AK`, though once `C` moves far enough out you need the dashed red extensions of the toothpicks.

:::tip
Tick **hint** to show the double tick marks on the equal-length toothpicks, then slide `C` slowly toward `B` and watch `G` merge into `D` while `I` merges into `H`.
:::
