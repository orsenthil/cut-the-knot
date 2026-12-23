---
game: Two curved strips look as though the lower one is longer and flatter, but they are the same shape.
howToPlay: Drag either strip, or Tab to a dot on it and use the arrow keys, to move the strips apart and together. Move the sliders to change both strips, and press Reset to start again.
---

Two curved strips sit one below the other, and the lower one can look longer and not as tall as the upper one. This illusion is named for the psychologist [Wilhelm Wundt](wiki:Wilhelm_Wundt) and is also ascribed to Joseph Jastrow, so it belongs with the [Jastrow illusion](wiki:Jastrow_illusion): a family of [optical illusions](wiki:Optical_illusion) where equal shapes are judged unequal. How long a thing *looks* is a judgement by eye, but how long it *is* can be measured — and here the measurements agree exactly.

## The same shape, slid straight down

Each strip is the region between two [circular arcs](wiki:Circular_arc) of the same radius `R`. Measure an angle `t` from the straight-up direction. A point at angle `t` on an arc about a centre `(x, y)` is `(x + R sin t, y &minus; R cos t)`. The top edge uses its own centre and runs from `t = &alpha;` to `t = &minus;&alpha;`; the bottom edge uses a centre dropped by `D` and runs only from `t = &minus;K&alpha;` to `t = K&alpha;`. At the opening settings `R = 640`, `D = 48`, `&alpha; = 18&deg;` and `K = 0.90`. The top edge is `2R&alpha;` long and its chord is `2R sin &alpha;`; the bottom edge is `2RK&alpha;` long with chord `2R sin(K&alpha;)`. In the middle the strip is exactly `D` thick. Both strips are built from these same numbers, and at the start the second strip is the first slid straight down by `D` — a pure [translation](wiki:Translation_(geometry)). Sliding a shape does not stretch it, so the pair are [congruent](wiki:Congruence_(geometry)): same widths, same heights, same areas, whatever the sliders say.

One small wrinkle in the drawing: each edge is drawn as many short straight pieces between points on its arc, with `N = max(20, round(R/3))` pieces per edge — 213 at the opening settings. The drawn top edge stops one piece short of its left end, and the drawn bottom edge goes one piece past its right end, about 2 units at the opening settings. Both strips get exactly the same wrinkle, so they stay exact translates of each other. Only at the smallest radius with K at its largest does that extra bottom piece pass the top edge's end; it never changes either strip's size.

## Why the touching edges fool the eye

Look at the opening position. The bottom edge of the upper strip belongs to a circle centred `D` below the upper strip's centre. The top edge of the lower strip belongs to a circle centred `D` below *that* — so, when the strips start stacked, the two edges lie on one and the same circle, and their middle parts coincide. But they do not span the same arc: the lower edge of the upper strip spans `2K&alpha;`, while the top edge of the lower strip spans the full `2&alpha;`. With `K = 0.90` the lower strip's top edge sticks out beyond the upper strip's bottom edge at both ends, by `2R&alpha;(1 &minus; K)` of arc in all — about 40 units at the opening settings. The eye is handed a longer neighbouring edge to compare against, and judges the lower strip by it.

This holds only in the stacked, lined-up position. Drag the lower strip sideways, or by any amount other than exactly `D` straight down, and the two edges no longer lie on a shared circle. The strips themselves do not change when you drag them: each keeps its own outline, only its centre moves.

## What the sliders change

Every slider changes both strips in the same way, and puts them back in the stacked position. The **radius** slider sets `R` from 64 to about 1274 units: large radii make shallow, wide arcs, and small radii show the straight pieces of the drawing more plainly. The **gap** slider sets `D` from about 3 to 176 units — at once the thickness of each strip in the middle and the distance between the stacked centres. The **arc width** slider sets the half-angle `&alpha;` from 3.6&deg; to 27&deg;, so the chords and arc lengths grow or shrink together. The **lower edge** slider sets `K` from 80% to 95% — never 100% in this range, so the bottom edge of a strip is always the shorter edge, and the exposed extra arc of the lower strip's top edge is always there when the strips are stacked.

## Longer to the eye, equal to the ruler

At the opening settings each strip measures about 394 units across and 74 units tall, covers an area of about 18,061 square units, and is 48 units thick in the middle — the lower strip the same in every measurement. “Appears longer and not as tall” describes the judgement, not the strips: no ruler, and no change of sliders, can make one strip come out longer than the other, because there is only one outline here, drawn twice in two places.

:::tip
Try dragging the lower strip a little to one side, so the touching edges stop sharing a circle, and watch the impression change. Then set the radius to its smallest: the edges break into visible straight pieces, but the two strips still match piece for piece.
:::
