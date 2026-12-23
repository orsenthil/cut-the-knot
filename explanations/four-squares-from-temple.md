---
game: This is a drawing of four squares joined at their corners; line up A, B and C to see a surprise about two of their sides.
howToPlay: Drag A, B or C with a mouse or finger, or focus a point and use the arrow keys. Tick names or hint to see more, then press Reset diagram.
---

This old Japanese temple problem hangs four squares from three movable points. The drawing seems to wobble freely, but the moment A, B and C fall on one line one square becomes exactly twice the size of another. The applet's own construction is kept here, so you can watch the relation appear.

## Four hinged squares

The [squares](wiki:Square_(geometry)) AESX and CHIY are built on the sides AE and CH. The square BEKH is built on the diagonal BK, so its other corners E and H are found by rotating half of BK. Finally KINS is placed on KI, with N completing it. Every corner moves when you drag A, B or C, but each shape stays a square.

## Bottema's two centres

U is the centre of the square on AB and V the centre of the square on BC; applying [Bottema's theorem](wiki:Sangaku) twice makes triangles ABU, KSU, BCV and IKV [right isosceles](wiki:Isosceles_triangle). Consequently K is the midpoint of UV, and UV has the same length as SI, a diagonal of KINS. The logic test checks all four triangles, the midpoint and the equal lengths on every drawn-hinge configuration.

## Why the line-up doubles the side

When A, B and C lie on one line, the angle UBV is a right angle. By [Thales' theorem](wiki:Thales%27_theorem), B lies on the [circle](wiki:Circle) with UV as diameter, centred at K. Hence KB = KV = UV / 2. Since BK is a diagonal of the small square and SI = UV is a diagonal of the big one, `SI = 2 × BK`, and the sides have the same ratio: `side(KINS) = 2 × side(BEKH)`. The test confirms both on every exactly collinear case; the applet's own one-pixel tolerance can call a near miss "lined up", where the exact ratio is only close to 2.

## What this port keeps

The drawing follows the applet's method, including its choice of which square centre to use when the hinge is mirrored; outside the arrangement drawn on the page that choice can break the intermediate identities, but it does not change the answer for the stated problem. The old Show names and hint boxes are kept, Reset diagram is a modern convenience, and there is nothing to win or lose. The logic test compares the core with a second transcription of the bytecode on 944 configurations and after every possible drag.

:::tip
Try dragging A upwards until the pink line passes through B, then tick Hint to see the circle that appears around K.
:::
