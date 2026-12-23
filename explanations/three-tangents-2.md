---
game: Drag the three blue points on the circle and watch the three dashed green lines always cross at a single point `G`. There is nothing to win or lose.
howToPlay: Drag `A`, `B`, or `X` anywhere on the board, or focus a point and use the arrow keys. Tick **Show names** to toggle labels, or press Reset to start again.
---

Pick any three points `A`, `B`, and `X` on a circle and draw the [tangent lines](wiki:Tangent_lines_to_circles) `T<sub>A</sub>`, `T<sub>B</sub>`, and `T<sub>X</sub>` at those points. Where they cross, they form a triangle `EFW` &mdash; with `E = T<sub>A</sub> &cap; T<sub>X</sub>`, `F = T<sub>B</sub> &cap; T<sub>X</sub>`, and `W = T<sub>A</sub> &cap; T<sub>B</sub>`. No matter where you drag `A`, `B`, and `X`, the three lines `AF`, `BE`, and `WX` always meet at one point `G`.

## Incircle, excircles, and Ceva's theorem

From any point outside a circle, the two tangent segments to the circle have the exact same length:

> `|EA| = |EX|`, &nbsp; `|FB| = |FX|`, &nbsp; `|WA| = |WB|`

Plug those equal lengths into the ratio around triangle `EFW`:

> `(EX / XF) &middot; (FB / BW) &middot; (WA / AE) = 1`

When the circle lies inside triangle `EFW`, it is the triangle's incircle and all three touchpoints sit inside the sides, so each ratio is positive. By [Ceva's theorem](wiki:Ceva%27s_theorem), `AF`, `BE`, and `WX` meet at a single point `G` &mdash; the [Gergonne point](wiki:Gergonne_point) of `EFW`. When `A`, `B`, and `X` all lie on one semicircle, the circle becomes an [excircle](wiki:Incircle_and_excircles) of `EFW`: one touchpoint sits inside a side (positive ratio) and the other two sit on extensions of the sides (two negative ratios). Two minus signs cancel, so the signed Ceva product is still `+1` and the three lines still meet at `G`.

## From a circle to every conic

Notice what the theorem actually talks about: a second-degree curve, three lines tangent to it, and three lines meeting at a point. None of those mention distance, angle, or "inside versus outside". In [projective geometry](wiki:Projective_geometry), every non-degenerate [conic section](wiki:Conic_section) &mdash; ellipse, parabola, or hyperbola &mdash; is a projective image of a circle, and projective maps preserve tangency and concurrency. Proving the theorem for one circle's incircle therefore proves it for every excircle and for every ellipse, parabola, and hyperbola too: if a conic touches sides `QR`, `PR`, and `PQ` of triangle `PQR` at `U`, `V`, and `W`, then `PU`, `QV`, and `RW` are always concurrent.

## The See-Saw limit

Drag `A` and `B` until they sit directly across a diameter of the circle. Their tangents `T<sub>A</sub>` and `T<sub>B</sub>` become parallel, sending corner `W` off to infinity. In that limit, line `WX` becomes the line through `X` parallel to `T<sub>A</sub>` and `T<sub>B</sub>` &mdash; and it still passes right through the crossing `G` of `AF` and `BE`. That limiting case is the See-Saw Lemma.

:::tip
Drag `X` down past the line `AB` onto the bottom half of the circle: watch the circle switch from an excircle of `EFW` to its incircle while `G` glides smoothly inside the circle as the Gergonne point.
:::
