---
game: Stretch each side of a triangle past its corners and six new dots appear — they always land on one circle.
howToPlay: Drag corners A, B or C, or slide the red dot at the bottom to change how far the sides stretch. Tick &ldquo;Show hint&rdquo; to see why the dots share a circle.
---

Extend every side of a [triangle](wiki:Triangle) past both of its corners and you get six new points. The surprise is that those six points always lie on a single circle — and the centre of that circle never moves, however far you extend the sides.

## Extending the sides

Call the side lengths `a = BC`, `b = CA` and `c = AB`. At corner A, both neighbouring sides are extended past A by the length `a` — the side opposite A. The same rule at the other corners uses `b` at B and `c` at C, giving two points at each corner, six in all. The red dot at the bottom adds one common extra amount `x` to all six extensions, so the corner A extensions measure `a + x`, those at B measure `b + x`, and those at C measure `c + x`. The statement above is about every value of `x`, not just `x = 0`.

## Why the centre is the incenter

The [incenter](wiki:Incenter) I is where the three internal [angle bisectors](wiki:Angle_bisector) meet — the bisectors shown by the hint. Look at corner A and its two extended points. They sit on opposite rays of the two sides through A, at the same distance `a + x` from A, and the line AI bisects the vertical angle between those rays just as it bisects the angle of the triangle at A. So the two triangles from A to I and to the extended points have a side `a + x`, the included half-angle, and the common side AI in common: they are congruent, and I is the same distance from both extended points. Repeating this at B and at C shows all six points are the same distance from I.

## How big is the circle?

Let `s = (a + b + c)/2` be the [semiperimeter](wiki:Semiperimeter) and `r` the radius of the [incircle](wiki:Incircle_and_excircles). At corner A, write the angle as `2α`. Then `AI = r / sin α`, and the angle between AI and an extended point is `180° − α`, so by the cosine rule the distance from I to that point satisfies

> `R² = (a + x)² + AI² + 2(a + x)·AI·cos α`.

Since `tan α = r / (s − a)`, this simplifies to `R² = (s + x)² + r²` — the same at B and at C, which is exactly why the six points match up. Only `s + x` and `r` appear, so changing `x` merely changes the radius: every choice of `x` gives a circle with the same centre I, a family of concentric circles.

## Two special positions

At `x = 0` the construction is the classical one: each side extended past a corner by exactly the opposite side. At `x = −s` the formula gives `R = r`, so the six points lie on the incircle itself — some of them now fall back along the sides instead of sticking out, because `a − s` is negative. The concyclicity holds for every `x`, even then. It holds only for a genuine triangle, though: if the corners are dragged onto one line, or two corners coincide, there is no incenter and the six points have no common circle.

:::tip
Slide the red dot all the way left: the circle shrinks onto the incircle, and the six dots end up inside the triangle, on the circle that touches all three sides.
:::
