---
game: "This is a picture, not a game: three points sit on a circle, and the angle where two of them meet is always half the angle at the middle."
howToPlay: Drag A, B or C around the circle, or focus one and use the arrow keys (Shift for bigger steps). Tick the box to show the point names.
---

Drag the three points anywhere you like. The blue angle at A and the blue angle at O change together, no matter how the picture is moved. Here is the reason, including the awkward cases.

## Two angles over one arc

The chords AB and AC cut the [circle](wiki:Circle) into two arcs. The one that does not contain A is the arc the angle at A stands on; O, the centre, stands on that same arc. An [inscribed angle](wiki:Inscribed_angle) measures half its arc, and a central angle measures the whole arc, so

> `∠BOC = 2∠BAC.`

This is Proposition III.20 of [Euclid's Elements](wiki:Euclid%27s_Elements). The logic test measured the arcs the applet actually draws at 345,674 usable positions of three points and found the factor of two every time, to within a billionth of a degree.

## Why the factor is two

Let A′ be the point opposite A (the dashed diameter). Triangles AOB and AOC are [isosceles](wiki:Isosceles_triangle), because OA, OB and OC are all radii. Each pair of red or green base angles is therefore equal, and an exterior angle of a triangle equals the two far interior angles added together. Adding or subtracting those base angles gives the central angle as exactly two copies of the angle at A. The test checked both the equal base angles and the right angle each of B and C makes with the diameter AA′.

## When the angle is bigger than a quarter turn

If ∠BAC is more than 90°, the arc BC it stands on is more than half the circle. A single small arc at O would then be the wrong arc, so the applet draws the central angle in two pieces through A′: `∠BOA′ + ∠A′OC`. Their sum is the large central angle, still twice ∠BAC. The test checked that the applet's own choice — one arc below 90°, two arcs at or above it — matches this rule at every position.

## What if B or C lands on A?

One chord shrinks away. The applet then draws the [tangent](wiki:Tangent) at A, and the angle between that tangent line and the surviving chord is half the central angle over that chord — the [alternate segment theorem](wiki:Alternate_segment_theorem). The check confirmed this for all 10,080 tangent configurations. One quirk is kept from the applet: it marks whichever of the two tangent rays its orientation test chooses, so sometimes the marked angle is the supplementary one (`180° − half`); the status line reports the smaller angle as well. The page also notes that angles from opposite arcs of a chord add to 180°: that is true for opposite corners of a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), but if A and A′ happen to lie on the *same* arc of BC the two angles are equal instead — the test checks both cases separately.

:::tip
Try pulling B slowly round to A: watch the blue central angle shrink with the inscribed one, then change into the tangent-and-chord picture.
:::
