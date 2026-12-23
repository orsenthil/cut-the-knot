---
game: "This picture builds a small circle in a triangle's corner that touches the two sides and the circle around the triangle."
howToPlay: Drag A, B or C, or focus a dot and use the arrow keys. Tick the hints to see the build steps, and press Reset to start again.
---

A circle that fits into a corner of a triangle and also touches the circle through all three corners is called mixtilinear. Its centre is not obvious — but one line through the incenter finds both touching points at once. The original cut-the-knot page now shows a GeoGebra version; a 2010 archive snapshot of that same address has the Java applet this port follows.

## Finding the centre

The [incircle](wiki:Incircle) has centre `I`. Draw the line through `I` at right angles to the [bisector](wiki:Angle_bisector) `AI`. It meets sides `AB` and `AC` at `D` and `E`. Put a perpendicular to `AB` at `D` and one to `AC` at `E`; they meet at `K` on `AI`. The circle centred at `K` through `D` and `E` touches the two sides and the [circumcircle](wiki:Circumscribed_circle). Tip: tick **Show hint 1** to see the right angles.

## The radius formula

The applet's own page states exactly one formula: `r = r_A cos²(α/2)`, where `α = ∠BAC`, `r` is the inradius and `r_A` is the mixtilinear radius. The logic test recomputed both radii from the construction for 261 triangles — acute, obtuse, wide and mirrored — and the identity held every time, to floating-point precision. Equivalently, `r_A = r / cos²(α/2)`; a wider corner makes the small circle much bigger.

## The chord through D and E

The page linked as the explanation states `BE = BF = ac/p` and says the chord `EF` meets the incenter `I` at right angles to `BI`, all for the circle at corner `B`. Our applet draws the circle at corner `A`, so the same statement reads `AD = AE = bc/p` with `p = (a+b+c)/2`, and `DE ⟂ AI` with `I` on `DE`. Both were tested on all 261 triangles and hold. The chord claim is immediate from the construction; the length claim is the one proved by an [inversion](wiki:Inversive_geometry) in the circle of radius `√(bc)` about `A`.

## What the hints add, and two quirks

**Show hint 1** draws the incircle's spokes to the sides and the angle marks used in that inversion proof. **Show hint 2** draws the guide through the circumcentre `O`, the shared point `A′`, and the feet `M` and `X`; the applet's `CommonPoint` finds `A′` by stepping one radius from `K` toward `O`. Its circle radii are also averages of three measured distances, not a single one, and its line intersection returns "not a number" for almost-parallel lines — then this port simply hides the construction. This is different from Ex Mixtilinear, whose circles touch the lines `AK` and `BC`, and from the concurrence and sangaku applets, which draw several mixtilinear circles at once.

:::tip
Try making angle A almost a right angle, then a narrow one: watch the status line's two radii and compare their ratio with `cos²(A/2)`.
:::
