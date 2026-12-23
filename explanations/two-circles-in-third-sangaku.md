---
game: Two small circles sit inside a big circle, one above and one below a chord; watch them change as the touching point slides.
howToPlay: Drag X along the chord with a mouse or finger, or focus X and use the arrow keys. Drag V or E to move the big circle and chord, and press Check the ratio to test what stays the same.
---

A point X slides along a chord of a big circle, and two small circles grow and shrink as it moves — one touching the chord at X above it, one below, each touching the big circle from inside. The surprise, in this [sangaku](wiki:Sangaku), is that the ratio of the two small radii never changes, wherever X sits on the chord.

## The ratio, from two right triangles

Call the big radius `R`, the small radii `a` (above the chord) and `b` (below), let `d` be the signed distance from the centre V to the chord, and let `p` be the sideways distance from V to X. Tangency means the distance from V to each small centre is the big radius minus the small radius. The [Pythagorean theorem](wiki:Pythagorean_theorem) then gives two equations:

> `p² + (a + d)² = (R − a)²` and `p² + (b − d)² = (R − b)²`

Solving each for its small radius gives `a = (R² − p² − d²) / 2(R + d)` and `b = (R² − p² − d²) / 2(R − d)`. Divide them and `p`, which is the only thing that depends on X, cancels:

> `a / b = (R − d) / (R + d)`

That ratio stays fixed while X sweeps the chord, for every radius and chord distance. Slide X to either end and one circle swells while the other shrinks to nothing, yet the ratio holds.

## Why the far ends line up: orthocentre and similar triangles

Let P and Q be the far ends of the small [diameters](wiki:Diameter) through X, let M and N be the points where the small circles touch the big one, and let R and S be the top and bottom of the big circle, so RS is a diameter. Because a diameter subtends a right angle, the angles at M and N are right angles, with the twin of ∠XMP being ∠XNQ. Drawing PM and RN, MS and QS makes them altitudes of triangle RST meeting at X, so X is its [orthocentre](wiki:Orthocenter) and TX, the third altitude, is the chord line itself: T, where PR meets QS, always lies on the chord. The [similar triangles](wiki:Similarity_(geometry)) TXP, TWR and TXQ, TWS then give `PX/RW = TX/TW = QX/SW`, hence `PX/QX = RW/SW` — a ratio built only from the fixed diameter RS and the chord, another way to see the [invariant](wiki:Invariant_(mathematics)). The hint button marks the two right angles at M and N.

## A third proof, by inversion

A third solution inverts the picture in a circle centred at X. Each small circle, being [tangent](wiki:Tangent) to the chord at the centre of inversion, becomes a straight line parallel to the chord; the big circle becomes the line through RS's tangents. If `k` is the power of X in the big circle, the images of P and Q sit at distances `R + d` and `R − d` from X, so `2a(R + d) = k` and `2b(R − d) = k`, and the same ratio `(R − d)/(R + d)` falls out. [Inversion](wiki:Inversive_geometry) was probably not available in Edo-period Japan, but it explains why the shared numerator `R² − p² − d²` appears in both radii.

## Where the picture breaks

The formulas need `p² + d² &lt; R²`: X must lie inside the big circle, on the chord segment itself. Drag X past either end of the chord and a radius goes negative, so nothing is drawn. The drawing also disappears when the centre V and the chord end E are less than a pixel apart. When X sits exactly below V, the lines PR and QS coincide and T is not drawn — slide X slightly and it returns.

:::tip
Drag E to move the chord up or down and watch the ratio change with d; then slide X from end to end and check that it does not.
:::
