---
game: "This is a picture to explore: two squares share a point, and more squares sit on the outline made by their far corners. There is nothing to win or lose."
howToPlay: Drag the round points P, Mc and Q, or focus one and use the arrow keys. Press Show names to see the point labels, and Reset to start again.
---

Move the three round points and watch the four side squares. Their sizes change, but two totals stay locked together. Put Mc in just the right place and you get the [Pythagorean theorem](wiki:Pythagorean_theorem) as a bonus.

## A quarter turn makes the crossing

Each of the two starting squares has a diagonal ending at Mc. Turn the first square a quarter turn about the middle of its diagonal and its far corner A lands on B; do the same to the second square and C₂ lands on C₁. Choose the middle of P and Q as origin, write `s = (Q − P)/2` and `d = Mc − (P + Q)/2`, and call that quarter turn `R`. Then the two crossing lines have directions `s − R(s)` and `s + R(s)`. Their dot product is `|s|² − |R(s)|² = 0`, so the lines are at right angles. The four corners A, B, C₂, C₁ make an [orthodiagonal quadrilateral](wiki:Orthodiagonal_quadrilateral): a [quadrilateral](wiki:Quadrilateral) whose diagonals cross at right angles.

## Red area equals blue area

A [square](wiki:Square_(geometry)) on a segment of length `x` has [area](wiki:Area) `x²`. The two red side squares total `2(|s|² + |d|²)`, because the cross terms cancel. The blue ones total `|d + s|² + |d − s|²`, which is the same number. The original squares are smaller: each has a diagonal rather than a side along that segment, so its area is half, and together they come to `(|d|² + |s|²)/2` — exactly half of the shared total. The logic test checked this for thousands of positions, including every Mc on a grid, and confirmed it each time.

## The Pythagorean case

When Mc lies on the line from P to Q, the two diagonals of A B C₂ C₁ cross at Mc: the applet calls this `GotIt` (its test allows a two-pixel gap). Now the cross terms vanish separately, so the two red squares are equal, and each one has the same area as the two original squares together. That is the Pythagorean theorem in disguise. When Mc is not on the line, the red squares can differ; only their total matches the blue total. The port keeps the applet's two-pixel test rather than asking for an exact match.

:::tip
Switch on Show names, then use the arrow keys on Mc to walk it toward the line from P to Q. Watch the readout stay balanced while the picture changes.
:::
