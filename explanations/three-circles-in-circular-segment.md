---
game: Drag the three corners around the big circle and watch how the three smaller circles and their centers stay linked. There is nothing to win or lose.
howToPlay: Drag a corner along the big circle, or focus it and use the arrow keys. Tick *names* or *hint* to show labels and guide lines, and press Reset to start again.
---

Draw a horizontal chord `AB` inside a circle `O(R)` and pick a third point `C` on the circle. Drop the straight line `CK` perpendicular to `AB`. Three smaller circles fit neatly above `AB`: the triangle's own [incircle](wiki:Incircle_and_excircles) `I(r)`, and two circles `P(r₁)` and `Q(r₂)` wedged into the two corners between `AB`, `CK` and the outer arc.

## The 1901 Fukushima sangaku

This figure comes from a surviving 1901 [sangaku](wiki:Sangaku) wooden temple tablet from Fukushima Prefecture (recorded as Example 2.4 in Fukagawa and Pedoe's *Japanese Temple Geometry Problems*). Its challenge is remarkably simple: show that the two corner radii add up to the diameter of the incircle:

> `r₁ + r₂ = 2r`

No matter where you slide `C` along the arc above `AB`, or how high or low you move the chord `AB`, as long as the foot `K` stays on the segment `AB`, the sum `r₁ + r₂` stays locked to `2r`.

## More than a sum of radii

The thick red segment `PQ` reveals something stronger than the tablet asked for: the incenter `I` is not just at the average height of `P` and `Q`—it is the exact **midpoint** of `PQ`. That `P`, `I` and `Q` are collinear is a special case of [Thébault's theorem](wiki:Th%C3%A9bault%27s_theorem) (Problem III) for the cevian `CK`. Since all three circles rest on the line `AB`, their heights above `AB` are `r₁`, `r` and `r₂`; putting `I` halfway between `P` and `Q` immediately forces `(r₁ + r₂)/2 = r`.

## What the hint lines reveal

Tick *hint* and *names* together. The three vertical dashed lines drop from `P`, `I` and `Q` to their touchpoints `S`, `W` and `T` on `AB`, while `UV` marks the horizontal diameter of the incircle. Because `P` and `Q` also touch the vertical altitude `CK`, the foot `K` sits at horizontal distance `r₁` from `S` and `r₂` from `T`. So when `K` lies on `AB`, the span `ST = r₁ + r₂ = 2r = UV`, and `W` is the exact midpoint of `ST`. The logic test checked every one of these identities across hundreds of triangles.

## When the foot leaves the chord

The original page states `r₁ + r₂ = 2r` and "`I` is the midpoint of `PQ`" without spelling out what happens when you drag `C` past `A` or `B` so that `K` falls outside the segment `AB`. Testing the applet's formula across the entire circle reveals two distinct regimes outside `AB`:

First, when `C` lies on the *farther* arc from `AB` (across the horizontal diameter through `O`), one of the two circles flips to the opposite side of `AB` and touches `O(R)` *externally* instead of internally. In this regime `I` is still the exact midpoint of `PQ`, but because one height is now signed negatively, the radii satisfy `|r₁ − r₂| = 2r` rather than `r₁ + r₂ = 2r`.

Second, when `C` lies on the *nearer* arc between `AB` and the horizontal diameter, the vertical line `CK` meets the circle at two points on the same side of `AB`. Because the applet's formula uses only `K` and which side of `AB` holds `C`, it draws the circles belonging to the opposite intersection `C'` across the diameter—so in this narrow zone `I` of `ABC` is *not* the midpoint of `PQ` (the midpoint is instead the incenter of `ABC'`).

:::tip
Tick *names* and *hint*, drag `A` down so `AB` is a lower chord, and slowly sweep `C` past `B`: watch the smaller blue circle shrink to a point at `B`, then pop through to the underside of `AB`.
:::
