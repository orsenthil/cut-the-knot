---
game: A triangle sits in a circle, with one side straight through the middle, and a smaller circle hugs two sides and the big circle.
howToPlay: "Drag the top dot A around the circle, or focus it and use the arrow keys. Tick \"Show hint\" to see where the small circle touches the sides, and press Reset to start over."
---

Move A anywhere on the arc and the two circles change size together. A temple problem from 1842 asks how the smaller one compares with the circle inside the triangle; the answer is a fixed ratio, never a coincidence of the drawing.

## The page's claim

With the bottom side of the triangle a diameter, the angle at A is a right angle. If the small circle has radius `r1` and the [incircle](wiki:Incircle) has radius `r`, the [sangaku](wiki:Sangaku) asks to prove `r1 = 2r`. A second tablet from 1893 asks for the same radius as the two legs added minus the diameter: `r1 = a + b - c`. Both are true. The logic test checks all 220 positions on the arc, not just the pretty symmetric one; it also checks the more general rule `r = r1 cos²(alpha/2)`, including 160 triangles with no diameter at all.

## Where the small circle comes from

The drawing uses one neat trick. From the incenter I, draw the line at right angles to IA; it crosses AB at D and AC at E. Those two points are where the small circle touches the sides. Lines through D and E at right angles to their sides meet at the small circle's centre K, and `KD` is its radius. The test checks that this circle really touches both sides and the [circumcircle](wiki:Circumscribed_circle) from inside in every case. The fact that D and E line up like that is the Sawayama lemma behind a family of mixtilinear circles; tick **Show hint** to see the contact chord.

## Not the other mixtilinear tablets

*MixtilinearSangaku3* puts one circle in each corner of any triangle and turns their three diameters into a historical recipe for the outer diameter. *MixtilinearConcurrence* joins each corner to its circle's touch point and proves the three lines meet on the incenter-centre line. *MixtilinearLike* is a different chord construction whose small circle has radius `PQ·QR/(PQ+QR)`. *ExMixtilinear* draws circles touching from outside and studies the excenter. This applet has just one circle, at the right-angle corner, and just one claim: `r1 = 2r`.

## Two honest quirks

The written page calls AB the diameter and says the small circle touches CA and CB; the applet actually draws BC as the diameter and puts the circle at A, touching AB and AC. That is the same picture with the letters moved, so this port keeps the applet's labels. Also, the applet's blue circle is not drawn at the true inradius: its `GetIncircle` averages the distances to IA, BC and CA, and the first of those is zero, giving `2r/3`. The construction only needs the centre I, so the sangaku claim is unaffected. The original page now shows Sun's Java VM notice instead of a running applet; this port reconstructs the drawing and the construction from the applet's bytecode.

:::tip
Try ticking **Show hint**, then slide A towards B: watch both touching points run along the sides while the ratio stays at two.
:::
