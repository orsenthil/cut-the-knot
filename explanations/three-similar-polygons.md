---
game: "Drag the corners of a polygon built on a straight line and watch two matching copies follow it, with the green copy's tip always landing back on the line. There is nothing to win or lose."
howToPlay: Drag any blue dot (or focus it and use the arrow keys) to reshape the figure. Use the Sides buttons to pick anywhere from 3 to 20 sides, tick Show names for labels, or press Reset to start again.
---

Start with three [collinear](wiki:Collinearity) points `A`, `B`, `C` and build an `N`-gon `A X₀ … X_{N−3} B` on segment `AB`. Construct a directly [similar](wiki:Similarity_(geometry)) copy `B Y₀ … Y_{N−3} C` on `BC`, and an oppositely oriented similar copy `X₀ Z₀ … Z_{N−3} Y₀` on `X₀Y₀`. No matter how you drag the vertices, `Z₀` never leaves the line `AB`.

## Why the first copy is a homothety

Place the line `AB` along the real axis of the [complex plane](wiki:Complex_plane). Because `A`, `B`, `C` are all real, the ratio `λ = (C − B) / (B − A)` is a real number, and the direct similarity sending `(A, B)` to `(B, C)` is simply:

> `f(z) = B + λ(z − A)`

When `λ ≠ 1`, this map is a [homothety](wiki:Homothety) centered at the real point `O = (B − λA) / (1 − λ)`, which is where the line `X₀Y₀` meets `AB`. When `λ = 1` (`B` is the midpoint of `AC`), `f` is a pure translation parallel to `AB`, and `X₀Y₀` is parallel to `AB`. In both cases, `f` maps line `AB` to itself and line `X₀Y₀` to itself, so `Xᵢ` and `Yᵢ = f(Xᵢ)` are always on the same line: either both lie on `AB` or both lie on `X₀Y₀`.

## Why the flipped copy swaps the two lines

The oppositely oriented similarity sending `(A, B)` to `(X₀, Y₀)` uses complex conjugation:

> `g(z) = X₀ + ((Y₀ − X₀) / (B − A)) · conj(z − A)`

Substituting `z = X₀` and using `Y₀ − X₀ = (B − A) + (λ − 1)(X₀ − A)` gives:

> `Z₀ = g(X₀) = X₀ + conj(X₀ − A) + ((λ − 1) / (B − A)) · |X₀ − A|²`

The imaginary parts of `X₀` and `conj(X₀ − A)` cancel identically, and the third term is real, so `Im(Z₀) = 0`: `Z₀` always lies on line `AB`. Moreover, for any point `z = X₀ + t(Y₀ − X₀)` on line `X₀Y₀` (`t ∈ ℝ`), the difference `g(z) − Z₀ = (t / (B − A)) · |Y₀ − X₀|²` is purely real, so `g` maps the entire line `X₀Y₀` onto `AB`. Conversely, since `g(A) = X₀` and `g(B) = Y₀`, `g` maps line `AB` onto `X₀Y₀`. Thus `g` is a dilative reflection (or glide reflection when `λ = 1`) that swaps the two lines.

## Verified claims

The automated test suite checks all five claims from the original page across `N = 3` through `20` (including `B` between `A` and `C`, `B` outside `AC`, and the parallel midpoint case `λ = 1`): `Z₀` stays on `AB`, every edge ratio and polygon orientation matches, placing any `Xᵢ` (`i &gt; 0`) on `X₀Y₀` puts `Zᵢ` on `AB` while `Yᵢ` stays on `X₀Y₀`, and placing `Xᵢ` on `AB` puts `Zᵢ` on `X₀Y₀` while `Yᵢ` stays on `AB`. Unlike the Java applet's angle-and-intersection construction, which drops vertices when consecutive points of `X` become collinear, this port evaluates the exact similarity maps directly so the polygons stay smooth everywhere.

:::tip
Set **Sides** to `4`, tick *Show names*, and drag `X₁` onto the dashed line `X₀Y₀` (then onto line `AB`): watch `Y₁` stay on the same line while `Z₁` jumps cleanly onto the other line.
:::
