---
game: Move the lines and watch how the angle where they meet matches the arcs they cut from the circle.
howToPlay: Drag the dot where the lines meet, or a dot on either line. You can also focus a dot and use the arrow keys, tick the boxes, or slide a line sideways.
---

Two straight lines cross a [circle](wiki:Circle) and meet at A. The angle at A never seems to match just one arc. It matches two at once — and whether you add or subtract them depends only on where A sits.

## Two arcs, one angle

Each [secant](wiki:Secant_line) cuts the circle twice. The points nearest A are called B and C; the far ones are D and E. When A is inside the circle, the angle at A is `half of (arc BC + arc DE)`. When A is outside, it is `half of (arc DE − arc BC)`, taking the positive difference. Drag A across the circle and watch the status line switch from one rule to the other. The old applet's formula was checked on thousands of random positions and holds in every one.

## A tangent is just a collapsed secant

If a line only touches the circle, its two cutting points merge into one and that arc shrinks to zero. The outside rule still works: the angle is `half of (arc DE − arc BC)`. This is the usual [tangent](wiki:Tangent_line)–secant angle rule, and the check tries hundreds of exact tangents to confirm it.

## What if A is on the circle?

Then one of the intercepts is A itself, so arc BC is `0` and the outside rule becomes `half of arc DE`. That is the [inscribed angle](wiki:Inscribed_angle) theorem in disguise. Put A at the centre instead: the two lines are diameters, the arcs are equal, and the angle equals its own [central angle](wiki:Central_angle) — exactly the special case the page starts from.

## Why sliding a line changes nothing

Press a slide button: one line moves sideways without turning, so the angle at A stays the same. The two cut-off arcs grow or shrink by equal amounts, which leaves their sum (inside) or difference (outside) unchanged. The page gives a neater proof by signing the arcs: going with the chosen direction round the circle counts positive, going against it counts negative. A parallel shift adds the same signed amount to both arcs, so the total cannot change.

:::tip
Try this: put A inside, note the angle, then slide line 1 all the way across until A is outside. The rule flips from a sum to a difference, yet the angle on the status line keeps the same value until you turn a line.
:::
