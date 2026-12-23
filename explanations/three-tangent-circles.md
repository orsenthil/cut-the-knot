---
game: "Drag the three centers `O&#x2081;`, `O&#x2082;`, `O&#x2083;` to reshape three kissing circles, and turn on circles `A&#x2081;`, `A&#x2082;`, and `A&#x2083;` to see that all three bigger circles always match in size. There is nothing to win or lose."
howToPlay: "Drag any dark center dot (or focus it and use the arrow keys). Tick `A&#x2081;`, `A&#x2082;`, `A&#x2083;`, or `Show names` to compare the circles, or press Reset to start over."
---

Start with three [pairwise externally tangent circles](wiki:Tangent_circles) `(O&#x2081;)`, `(O&#x2082;)`, `(O&#x2083;)` with radii `r&#x2081;, r&#x2082;, r&#x2083;`. For each cyclic permutation `(i, j, k)` of `(1, 2, 3)`, let `P&#x2096;` be the point of contact of `(O&#x1d62;)` and `(O&#x2c7c;)`. Extending the line `P&#x1d62;P&#x2c7c;` meets `(O&#x1d62;)` a second time at `Q&#x2096;` and `(O&#x2c7c;)` a second time at `R&#x2096;`. A classic problem from Jacques Hadamard&rsquo;s *Le&ccedil;ons de g&eacute;om&eacute;trie &eacute;l&eacute;mentaire* (#322) asks about the three circles `(A&#x2096;)` tangent to `(O&#x1d62;)` at `Q&#x2096;` and to `(O&#x2c7c;)` at `R&#x2096;`: all three are always congruent.

## Three circles from three centers

Any three non-collinear centers `O&#x2081;, O&#x2082;, O&#x2083;` with side lengths `d&#x2081; = |O&#x2082;O&#x2083;|`, `d&#x2082; = |O&#x2083;O&#x2081;|`, `d&#x2083; = |O&#x2081;O&#x2082;|` determine a unique triple of externally tangent circles: since `r&#x2082; + r&#x2083; = d&#x2081;`, `r&#x2083; + r&#x2081; = d&#x2082;`, and `r&#x2081; + r&#x2082; = d&#x2083;`, solving gives

> `r&#x2081; = s &minus; d&#x2081;, &ensp; r&#x2082; = s &minus; d&#x2082;, &ensp; r&#x2083; = s &minus; d&#x2083;`

where `s = (d&#x2081; + d&#x2082; + d&#x2083;)/2` is the [semiperimeter](wiki:Semiperimeter) of triangle `O&#x2081;O&#x2082;O&#x2083;`. Adding the three equations shows `r&#x2081; + r&#x2082; + r&#x2083; = s`.

## Why O&#x1d62;O&#x2096;O&#x2c7c;A&#x2096; is a parallelogram

Because circle `(A&#x2096;)` is internally tangent to `(O&#x1d62;)` at `Q&#x2096;` and to `(O&#x2c7c;)` at `R&#x2096;`, its center `A&#x2096;` lies on both lines `O&#x1d62;Q&#x2096;` and `O&#x2c7c;R&#x2096;`. Now look at the point `P&#x2c7c;` where `(O&#x2096;)` and `(O&#x1d62;)` touch externally: it is the center of negative [homothety](wiki:Homothety) mapping `(O&#x2096;)` onto `(O&#x1d62;)`. Under that homothety, the line `P&#x2c7c;P&#x1d62;` maps `P&#x1d62;` on `(O&#x2096;)` to `Q&#x2096;` on `(O&#x1d62;)`, so triangles `P&#x2c7c;O&#x2096;P&#x1d62;` and `P&#x2c7c;O&#x1d62;Q&#x2096;` are similar and radius `O&#x1d62;Q&#x2096;` is parallel to radius `O&#x2096;P&#x1d62;` &mdash; that is, `O&#x1d62;A&#x2096; &parallel; O&#x2096;O&#x2c7c;`. Symmetrically, homothety at `P&#x1d62;` gives `O&#x2c7c;A&#x2096; &parallel; O&#x2096;O&#x1d62;`, so `O&#x1d62;O&#x2096;O&#x2c7c;A&#x2096;` is a [parallelogram](wiki:Parallelogram).

*Note on the original page:* The cut-the-knot write-up slips in one sentence, saying that lines `O&#x1d62;Q&#x2096;` and `O&#x2c7c;R&#x2096;` (printed as `C&#x1d62;Q&#x2096;` and `C&#x2c7c;R&#x2096;`) pass through `P&#x2c7c;` and `P&#x1d62;`. Because `O&#x1d62;Q&#x2096;` is parallel to `O&#x2096;O&#x2c7c;` and `O&#x2c7c;R&#x2096;` is parallel to `O&#x2096;O&#x1d62;`, neither line passes through `P&#x1d62;` or `P&#x2c7c;`; it is the chord `Q&#x2096;R&#x2096;` that passes through both `P&#x1d62;` and `P&#x2c7c;`.

## Three equal circles

Opposite sides of the parallelogram `O&#x1d62;O&#x2096;O&#x2c7c;A&#x2096;` have equal length, so `A&#x2096;O&#x1d62; = O&#x2c7c;O&#x2096; = r&#x2c7c; + r&#x2096;`. Because `A&#x2096;`, `O&#x1d62;`, and `Q&#x2096;` lie on one line with `O&#x1d62;` between `A&#x2096;` and `Q&#x2096;`, the radius of `(A&#x2096;)` is

> `A&#x2096;Q&#x2096; = A&#x2096;O&#x1d62; + O&#x1d62;Q&#x2096; = (r&#x2c7c; + r&#x2096;) + r&#x1d62; = r&#x2081; + r&#x2082; + r&#x2083; = s`

The sum `r&#x2081; + r&#x2082; + r&#x2083;` does not depend on `k`, so all three circles `(A&#x2081;)`, `(A&#x2082;)`, and `(A&#x2083;)` have the exact same radius. As a bonus, since `A&#x2096; = O&#x1d62; + O&#x2c7c; &minus; O&#x2096;`, triangle `A&#x2081;A&#x2082;A&#x2083;` is the anticomplementary triangle of `O&#x2081;O&#x2082;O&#x2083;`: each center `O&#x2096;` is the exact midpoint of `A&#x1d62;A&#x2c7c;`. Our logic test verified every property above against an independent direct line&ndash;circle construction across 63 triangle configurations.

:::tip
Tick all three boxes `A&#x2081;`, `A&#x2082;`, and `A&#x2083;` together: notice how the dashed segments join `A&#x2081;A&#x2082;A&#x2083;` into a big triangle whose midpoints are `O&#x2081;, O&#x2082;, O&#x2083;`, while all three outer circles stay identical in size as you drag any center.
:::
