---
game: "Slide the three small circle centers until every circle touches the outer circumcircle, and watch the three lines `AA'`, `BB'`, and `CC'` meet at one point `P`. There is nothing to win or lose."
howToPlay: Drag the corners of triangle `ABC` or the three circle centers along their dashed lines (or use the arrow keys when focused). Press **Snap circles** to jump straight to tangency, then tick **extra** to see the Euler line.
---

This problem was sent to cut-the-knot by Ionut Onisor (Bucharest, Romania). Start with an acute triangle `ABC` and the feet `H<sub>a</sub>`, `H<sub>b</sub>`, `H<sub>c</sub>` of its three [altitudes](wiki:Altitude_(triangle)). Through each pair of altitude feet, draw a circle internally tangent to the [circumcircle](wiki:Circumcircle) at `A'`, `B'`, and `C'`.

## Why the triangle must be acute

Because vertices `B` and `C` lie on the circumcircle, a point on line `BC` sits strictly inside the circumcircle if and only if it lies strictly between `B` and `C`. In an acute triangle, all three altitude feet `H<sub>a</sub>`, `H<sub>b</sub>`, `H<sub>c</sub>` fall inside their sides and hence inside the circumcircle. Any two points strictly inside a circle have **two** circles through them that are internally tangent to the outer circle, found by solving a quadratic along their perpendicular bisector.

In an obtuse triangle (say obtuse at `B`), `H<sub>b</sub>` still lies inside the circumcircle, but `H<sub>a</sub>` and `H<sub>c</sub>` fall outside on the extended sides. A circle through one interior point and one exterior point must cross the circumcircle twice, so no tangent circle exists for two of the three pairs.

## Which choice of circles makes `AA'`, `BB'`, `CC'` concur

For each side of an acute triangle, one tangent circle puts `A'` on the opposite side of `H<sub>b</sub>H<sub>c</sub>` (and equivalently the opposite side of `BC`) from `A`, while the other puts `A'` on the same side as `A`. Remarkably, both touchpoints `A'<sub>1</sub>` and `A'<sub>2</sub>` keep the exact same distance ratio `BA'/CA'`, and across the three sides the unsigned ratios always multiply to 1:

> `(BA' / CA') &middot; (CB' / AB') &middot; (AC' / BC') = 1`

Since `A'`, `B'`, `C'` lie on the circumcircle, `sin(&ang;BAA') / sin(&ang;CAA') = BA' / CA'` up to sign. By the trigonometric form of [Ceva's theorem](wiki:Ceva%27s_theorem), lines `AA'`, `BB'`, and `CC'` concur whenever an **odd** number of the three touchpoints are separated from their opposite vertex: all three separated (the symmetric case checked by the applet), or any one separated and the other two on the same side. (The original cut-the-knot page stated that concurrency holds only when all three are separated, which misses the three asymmetric 1-separated, 2-same-side combinations.)

## Why `H<sub>a</sub>A'`, `H<sub>b</sub>B'`, `H<sub>c</sub>C'` meet on the Euler line

The three altitude feet `H<sub>a</sub>`, `H<sub>b</sub>`, `H<sub>c</sub>` lie on the [nine-point circle](wiki:Nine-point_circle) `(N, R/2)`, whose center `N` sits on the [Euler line](wiki:Euler_line) halfway between the circumcenter `O` and the orthocenter `H`. Take any touching circle through `H<sub>b</sub>` and `H<sub>c</sub>` tangent to the circumcircle `(O, R)` at `A'`. The pairwise [radical axes](wiki:Radical_axis) of these three circles — line `H<sub>b</sub>H<sub>c</sub>`, the tangent to `(O, R)` at `A'`, and the radical axis `L` of `(O, R)` and `(N, R/2)` — meet at one radical center `R<sub>a</sub>`.

Therefore the chord joining the two touchpoints `A'<sub>1</sub>` and `A'<sub>2</sub>` is the polar of `R<sub>a</sub>` with respect to `(O, R)`. Because `R<sub>a</sub>` lies on `L`, its polar must pass through `K`, the pole of `L` with respect to `(O, R)`. Since `L` is perpendicular to the line of centers `ON`, point `K` lies on the Euler line at exact position:

> `K = O + [R&sup2; / (ON&sup2; + &frac34;R&sup2;)] &middot; (H &minus; O)`

Even better, `H<sub>a</sub>` also lies on that polar chord `A'<sub>1</sub>A'<sub>2</sub>`, so `H<sub>a</sub>A'`, `H<sub>b</sub>B'`, and `H<sub>c</sub>C'` all pass through the exact same Euler-line point `K` — regardless of which of the two tangent circles you choose on each side.

:::tip
Press **Snap circles** and tick **extra** to see `K` on the dashed red Euler line through `O`, `G`, `N`, and `H`. Then drag one corner of triangle `ABC` past a right angle to watch two altitude feet leave the circumcircle.
:::
