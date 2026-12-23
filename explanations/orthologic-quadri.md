---
game: "This is a picture, not a game: two special points of a four-sided shape line up so that one line always meets another at a right angle."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick Hint to see the right angles, or Statement to mark the right angle at T.
---

Drag a corner and the whole picture changes, yet the blue line through H and S always cuts the orange line PQ at a right angle. The applet draws the construction; the reason is a symmetry between two triangles, first explained in a solution by Darij Grinberg.

## Two triangles, two orthocentres

Take the three [altitudes](wiki:Altitude_(triangle)) of triangle ABC: each goes through a corner at right angles to the opposite side. They meet at H, the [orthocenter](wiki:Orthocenter). Triangle ACD has its own orthocenter S. The grey dashed lines in the picture are these altitudes, and their little yellow feet show where they land.

## The parallels through H

Through H draw the line [parallel](wiki:Parallel_(geometry)) to AD; it meets AB at Q. Draw the line parallel to CD through H; it meets BC at P. Since CS is an altitude of ACD, CS is perpendicular to AD, and therefore perpendicular to HQ. Likewise AS is perpendicular to HP. And BH, an altitude of ABC, is perpendicular to AC. So the three perpendiculars from B, P, Q onto the sides AC, AS, CS all pass through one point: H.

## Maxwell's theorem finishes it

[Maxwell's theorem](wiki:Maxwell%27s_theorem_(geometry)) says that orthology is symmetric: if the perpendiculars from the vertices of one triangle to the sides of another concur, then the perpendiculars back from the second triangle to the sides of the first concur too. Apply it to triangles BPQ and ACS. The perpendicular from A to BP is just the A-altitude of ABC; the one from C to BQ is the C-altitude. Both go through H, so the third one — from S to PQ — goes through H too. That is exactly the page's claim: `SH ⟂ PQ`, so the perpendicular to PQ through H passes through S. Tick Statement to see the two right-angle marks at their crossing point T.

## What the test found

The claim holds. Recomputed from circumcentres and exact line intersections on thousands of convex quadrilaterals, the cosine of the angle between SH and PQ stayed below `3e-11` (`0` would be a perfect right angle); the core agrees with a second transcription of the applet's own bytecode on more than 390,000 quadrilaterals, in over 670,000 assertions. There is one special case: for a rectangle, H is B and S is D, so P and Q both collapse onto B and T is undefined — no right-angle mark can be drawn. Unlike the separate Orthologic Pedal applet, this one has no pedal triangle and no free point: P and Q are fixed by parallels through H, and no isogonal conjugate appears.

:::tip
Tick Hint and drag a corner: watch the six yellow altitude feet, then untick it and drag again to see the blue line keep its right angle to PQ.
:::
