---
game: Drag the three points `A`, `B`, `C` or the circle center `S` and watch the three green tangent lengths always balance in a Ptolemy-style sum. There is nothing to win or lose.
howToPlay: Drag any of the four handles, or focus one and use the arrow keys. Tick **names** or **extra** to show labels and the proof lines through `M`, or press Reset to start again.
---

Replace one vertex of a cyclic quadrilateral with a whole circle tangent to its circumcircle, and replace the three chords meeting that vertex with tangent segments to the new circle. Surprisingly, the exact same [Ptolemy's theorem](wiki:Ptolemy%27s_theorem) balance still holds. This is a special case of [Casey's theorem](wiki:Casey%27s_theorem) where three of the four tangent circles shrink to points (from Shklyarsky, Chentsov &amp; Yaglom, *Selected Problems and Theorems of Elementary Mathematics*, v. 2, #123(a)).

## Tangency as a center of similitude

Let the circumcircle `(ABC)` have center `O` and radius `r`, and let circle `(S)` have center `S` and radius `&rho; = |OS &minus; r|`. The two circles touch at the point `M` on ray `OS` at distance `r` from `O`: externally when `S` lies outside `(ABC)`, and internally (with `(S)` inside `(ABC)`) when `S` lies inside `(ABC)`. In both cases every point on `(ABC)` lies outside or on `(S)`, so the three tangents `ATa`, `BTb`, `CTc` always exist.

Tick **extra** to draw the lines `AM`, `BM`, `CM` meeting circle `(S)` again at `A'`, `B'`, `C'`. Because `M` is the [center of similitude](wiki:Homothetic_center) mapping circle `(ABC)` onto circle `(S)` with scale factor `&rho;/r`:

> `A'M / AM = B'M / BM = C'M / CM = &rho; / r`

Adding or subtracting `1` gives the ratio of the whole secant `AA'` to the chord `AM`:

> `AA' / AM = BB' / BM = CC' / CM = (r &plusmn; &rho;) / r`

Here the `+` sign applies when `(S)` is outside `(ABC)` (external tangency, so `M` lies between `A` and `A'`) and the `&minus;` sign applies when `(S)` is inside `(ABC)` (internal tangency, so `A'` lies between `A` and `M`).

## Power of a point locks the ratio

By the [power of a point](wiki:Power_of_a_point) theorem applied to circle `(S)` from `A`, `B`, and `C`:

> `AM &middot; AA' = (ATa)&sup2;`, &nbsp; `BM &middot; BB' = (BTb)&sup2;`, &nbsp; `CM &middot; CC' = (CTc)&sup2;`

Dividing `AM&sup2;` by `(ATa)&sup2;` gives `AM&sup2; / (ATa)&sup2; = AM / AA' = r / (r &plusmn; &rho;)`, so all three chord-to-tangent ratios are equal to the same constant:

> `AM / ATa = BM / BTb = CM / CTc = &radic;(r / (r &plusmn; &rho;))`

(The original cut-the-knot page has two linked algebra typos here: it divides by `&rho;` instead of `r` in `AA'/AM = (r &plusmn; &rho;)/&rho;`, carrying that over into `AM/ATa = &radic;(&rho; / (r &plusmn; &rho;))`, and describes the sign as whether `(ABC)` is outside or inside `(S)` rather than whether `(S)` is outside or inside `(ABC)`. Whenever `&rho; &ne; r`, only the formulas with `r` above match the geometry.)

## From Ptolemy to three tangents

The four points `A`, `B`, `C`, `M` all lie on circle `(ABC)`, so Ptolemy's theorem applies directly. Whichever arc contains `M` determines which vertex is opposite `M`:

> `M` on arc `AB`: `BC &middot; AM + AC &middot; BM = AB &middot; CM` &nbsp;&rArr;&nbsp; `BC &middot; ATa + AC &middot; BTb = AB &middot; CTc`
> `M` on arc `BC`: `AB &middot; CM + AC &middot; BM = BC &middot; AM` &nbsp;&rArr;&nbsp; `AB &middot; CTc + AC &middot; BTb = BC &middot; ATa`
> `M` on arc `CA`: `AB &middot; CM + BC &middot; AM = AC &middot; BM` &nbsp;&rArr;&nbsp; `AB &middot; CTc + BC &middot; ATa = AC &middot; BTb`

Since `AM`, `BM`, `CM` are all scaled by the exact same factor `&radic;(r / (r &plusmn; &rho;))` relative to `ATa`, `BTb`, `CTc`, dividing Ptolemy's identity by that common factor immediately proves the three-tangent identity. On the opening layout, `M` sits on arc `CA`, so the third equation is active until you drag `S` around the circle.

:::tip
Drag `S` straight across the dashed circle `(ABC)`: watch circle `(S)` shrink to a single point at `M` (where the tangent lengths become the plain Ptolemy chords `AM, BM, CM`) and then expand again inside `(ABC)` while the two sides of the equation stay equal.
:::
