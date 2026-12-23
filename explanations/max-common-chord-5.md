---
game: Two circles cross at P and Q, and two more circles keep meeting at the same new point W as the line through P moves.
howToPlay: Drag any of the four dots, or focus one and use the arrow keys. Press a button to change how A and B move, switch on a hint, or start again.
---

Move A or B and the whole drawing changes shape. Yet two new circles keep passing through the same pair of points, Q and W. What pins W down?

## The claim, in plain words

The circles C(E) and C(F) have centres E and F and cross at P and Q. A is on C(E), B is on C(F), and the chord AB goes through P. Let W be where the lines AE and BF meet. The page claims

> `E, Q, W, F lie on one circle; A, Q, W, B lie on another.`

Those are two [cyclic quadrilaterals](wiki:Cyclic_quadrilateral). Their [circumcircles](wiki:Circumcircle) C(EQWF) and C(AQWB) share both Q and W, so W is their second meeting point. The logic test checks all four points of each circle at 720 positions of A, 720 of B, 400 circle-mode drags and 300 random ones; every one passes.

## Why an angle at W never changes

Inscribed angles standing on the same arc are equal. Since the arc PQ of each given circle is fixed, the [inscribed angles](wiki:Inscribed_angle) PAQ and PBQ do not change when AB moves. Triangles AEP and BFP are isosceles, so their other base angles APE and BPF are fixed too, and

> `∠EPF = 180° − ∠APE − ∠BPF`
> `∠EWF = 360° − 2∠APE − 2∠BPF − ∠EPF = ∠EPF.`

That is the same as ∠AWB. Tick **Hint 1** to see the angles at P and W. One honest detail: as an ordinary angle at W the value is sometimes the supplement of ∠EPF, not ∠EPF itself — the equality is between the two lines AE and BF, which is what directed angles mean. The test accepts either, and both circle claims stay true.

## How the fixed angle gives the two circles

Equal (or supplementary) angles subtending the same chord put four points on one circle. Applying this to the chord EF gives E, Q, W, F, and to the chord AB gives A, Q, W, B. Tick **Hint 2** to see the angle AQB at Q, which is fixed for the same reason. The dashed green and red circles in the drawing are exactly the two the page names; they keep meeting at Q and W even while their centres move.

## What makes this one different

The other Max Common Chord applets ask different questions. The first uses the [radical axis](wiki:Radical_axis) PQ to maximise AP × PB; the second and third track the circle of centres and the longest chord; the fourth, "Two Circles and One More", uses the points where EP and FP meet the circles again. This fifth page instead takes W = AE ∩ BF and claims two circles through W and Q.

The original page still carries the Java applet, which modern browsers no longer run, so this port follows the applet's own bytecode for its starting points, drags and options. It has two harmless leftovers: its About string still says "Pythagorean Theorem, Proof #36", and dragging P or Q does not re-fix B, so AB can stop passing through P. The page's claim needs AB through P, so this port keeps that behaviour and says so in the status line; pressing **Reset** restores the chord. With **Adjust circles** selected, A and B are free and their circles follow them, as in the applet.

:::tip
Try dragging A until W jumps to the other side of EF: the angle at W flips to its supplement, but both circles still pass through Q and W.
:::
