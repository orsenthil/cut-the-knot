---
game: This picture cuts a circle into the same number of equal-size pieces as you choose, using only curved lines.
howToPlay: Pick how many pieces you want with the number box or the plus and minus buttons. Drag the dot along the middle line, or use Previous and Next, to light up a piece; tick Show centres to see where the curves turn.
---

A regular polygon can split a [circle](wiki:Circle) into equal slices, but some polygons cannot be drawn with ruler and compass — the seven-sided one is the famous example. This construction works for *every* number of pieces: it uses only chains of half-circles.

## How the curves are built

Draw the [diameter](wiki:Diameter) AB and cut it into N equal steps. One dividing curve is made of two [semicircles](wiki:Semicircle): a lower one whose diameter runs from A to a cut point, and an upper one whose diameter runs from that cut point to B. Both centres lie on AB. Tick *Show centres* to watch them line up. At step j the lower half has radius `R(N&minus;j)/N` and the upper half has radius `Rj/N`, where R is the big radius.

## Every curve is a semicircle long

The two halves of curve j have radii that add to exactly R. An [arc](wiki:Arc_(geometry)) of a half-circle is `&pi;` times its radius, so the whole curve measures `&pi;·R(N&minus;j)/N + &pi;·Rj/N = &pi;R` — exactly the big semicircle. The [perimeter](wiki:Perimeter) of a piece is two such curves, `2&pi;R`, the circumference of the original circle. The logic test confirms both lengths for every N from 2 to 100.

## Every piece has the same area

Put the diameter on an axis and give each curve a signed area: below the line counts negative, above counts positive. Curve j encloses `&pi;R²(2j&minus;N)/(2N)`. Neighbouring values differ by `&pi;R²/N` — one Nth of the whole disk — so all pieces have equal [area](wiki:Area). The test checks this both algebraically and by integrating every piece numerically for several N.

## Exact picture, rounded pixels

The applet rounds each radius to a whole pixel, so the drawn pieces are not *quite* equal: at N = 100 a piece can differ from `&pi;R²/100` by about 400 square pixels. The maths is exact; only the drawing is approximate. The original's about-box also calls itself &ldquo;Shapes of Constant Width&rdquo; — a leftover from a sibling applet, not what this page is about, so we follow the page. This applet is unrelated to NCircleRack (the wine-rack stacking puzzle) despite the similar name, and the original credits no one but [Alexander Bogomolny](wiki:Alexander_Bogomolny). The construction sidesteps what a [straightedge-and-compass construction](wiki:Straightedge_and_compass_construction) cannot always do with regular polygons.

:::tip
Try N = 2, then 3 and 7, and drag the probe: the highlighted piece changes shape but always has the same area and perimeter. Watch the centres stay on the line as you change N.
:::
