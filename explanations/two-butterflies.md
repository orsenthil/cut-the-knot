---
game: Two crossed shapes share one circle and one thick line, and each shape leaves coloured dots where its edges cross that line.
howToPlay: Drag the blue or red points around the circle, or focus a point and use the arrow keys, to lay the red dots exactly on the blue dots. Press *Line up the first three dots* to see it done, or *New butterflies* for a fresh pair.
---

Dragging ten points by hand until three pairs of dots coincide feels like luck — until the fourth pair lands in place as well, unasked. That forced fourth dot is the theorem this page celebrates, and the orange dots show it.

## Two butterflies on one chord

On the circle sit the ends A and B of a chord, and two crossed quadrilaterals — self-intersecting four-point figures, the blue one and the red one. Each is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) whose sides are joined in the order 1–2, 2–4, 4–3, 3–1, so two of its sides cross like butterfly wings. Extended, the four sides meet the chord line AB in four dots — blue for one butterfly, red for the other. This is the two-butterfly companion of the better-known [Butterfly theorem](wiki:Butterfly_theorem), where a single butterfly's two wing tips sit symmetrically about the midpoint of a chord.

## Three dots are enough

The claim is that if three *corresponding* dots coincide — say the first three blue dots with the first three red dots — then the remaining two dots coincide too. One proof writes the circle as `f = 0` in two ways, once from each butterfly's pairs of opposite sides, and restricts to AB. Measuring positions along AB from A (at `a`) to B (at `b`), with blue dots at `p, q, r, s` and red dots at `p', q', r', s'`, the two writings must agree. If `p = p'`, `q = q'` and `r = r'`, a short comparison of polynomials forces `s = s'` — essentially because `(x-p)(x-r)` cannot be absorbed into a multiple of `(x-q)` when q is a different point. The relation behind this is `(a-p)(a-r)(b-q)(b-s) = (a-q)(a-s)(b-p)(b-r)`, and solving it for the fourth coordinate gives the fourth dot.

The conclusion can also be built directly: construct a red butterfly on the circle through the first three blue dots only — each new red vertex is where the line from the previous vertex through a blue dot meets the circle again — and the untouched fourth side runs through the fourth blue dot. The remaining *pair* coincides, not two unrelated points.

## Why it is really a porism

Nathan Bowler's proof explains *why* three is enough. For a point P on AB, the map sending each point of the circle to the second meeting of its line through P with the circle, together with a half-twist when P is inside, is the restriction of a [Möbius transformation](wiki:M%C3%B6bius_transformation). Composing the four maps for the four dots gives one transformation with three fixed points on the circle — the two chord ends and a butterfly vertex — and a Möbius transformation with three fixed points is the identity. So any chain through the four dots that closes once closes from every starting point: a [porism](wiki:Porism). One closing start therefore makes every start close, for chains of 4, 6 and 8 sides alike.

## How far the theorem reaches

The theorem goes further. The two butterflies need not share a circle: their circles need only both pass through A and B. They need not even meet: as long as A and B lie on the [radical axis](wiki:Radical_axis) of the two circles, sharing three dots still forces the fourth. And because everything here is about points lying on lines, the result holds for any non-degenerate conic — replace the second circle with an ellipse through A and B and the forced fourth dot remains. That incidence-only flavour is shared with [Pascal's theorem](wiki:Pascal%27s_theorem). Jones's "double butterfly" version is the same statement seen in a mirror: reflecting in the perpendicular bisector of AB swaps the ends and reverses the dot order, which preserves the coincidences.

The orange signal is weaker than the theorem. It lights when the first three blue dots each lie within 1.3 units of a distinct red dot, in any order, and never looks at the fourth blue dot — so an orange flash does not by itself guarantee that the *corresponding* fourth pair coincides, though the theorem does when the pairs truly correspond. The fourth pair's distance is reported separately in the status line. A side almost parallel to AB may have no dot until a point is moved.

:::tip
Try this: press *Line up the first three dots*, read the fourth pair's distance in the status line, then drag just one red point a little and watch all four pairs drift apart — then drag it back and see the fourth pair snap home with the other three.
:::
