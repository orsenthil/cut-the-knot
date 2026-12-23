---
game: "This is an illusion, not a game: round rings and straight-sided triangles can look bent when other lines cross them."
howToPlay: Slide the spacing bar, drag the dot on the little track or move it with the arrow keys, and choose which shape goes on top. Press Reset picture to start again.
---

Two sets of lines are laid over each other, and neither set is actually bent. Change the spacing and watch how strongly your eyes disagree with the coordinates on the screen.

## Two ways to cross the lines

Let `S` be the side of the square the applet draws in, `S = min(width, height) − 15`. In *Triangle on Circles* it draws nested rings with diameters `S, S−2s, S−4s, …`, where `s` is the spacing, and one triangle whose corners lie on the largest ring. In *Circle on Triangles* it draws nested triangles whose corner radii are `S, S−3s, S−6s, …`, then three rings of radii `trunc(S/6)`, `trunc(S/3)` and `trunc(S/2)`. The truncations are the applet's own integer divisions; on the 400-by-300 canvas they give 47, 95 and 142. The old AWT scrollbar was built as `(HORIZONTAL, 10, 4, 2, 40)`: Java caps its value at `40 − 4 = 36`, so this page offers spacing 2 to 36.

## The shapes are exact

Each ring here is a real [circle](wiki:Circle): its width and height are the same number, and all rings share one centre. Each triangle joins three points at angles 90°, 30° and 150° around that centre, which makes it a straight-sided, near-[equilateral triangle](wiki:Equilateral_triangle); integer rounding of the corners changes a side by at most about 1.2 pixels. The logic test checks every spacing from 2 to 36 on 77 odd and even canvas sizes in both modes — 5,390 drawings — against a second transcription of the applet's own drawing bytecode. All sides are equal within that rounding and all signed areas are positive, so none of the triangles is concave in the drawing.

## The eye supplies the bend

The cut-the-knot page says: *"Circles on triangles do not appear quite round. Triangles on circles look concave. Similar to [Poggendorff](wiki:Poggendorff_illusion), [Hering](wiki:Hering_illusion), [Orbison](wiki:Orbison_illusion), [Zöllner](wiki:Z%C3%B6llner_illusion) illusions, the crossing lines distort the perception of the lines they cross."* This is a claim about [perception](wiki:Optical_illusion), not geometry: the test confirms the coordinates are exact, so what bends is the look, not the lines. The original page still embeds this Java applet (checked live on 27 November 2026), so no archive copy was needed. This port keeps its two pictures and spacing range; it only replaces the grey canvas and AWT controls with SVG and labelled buttons, and adds a draggable dot as a second way to set the spacing. There is no win or loss because the applet has none.

:::tip
Try switching pictures at spacing 2: the rings stay exactly round even when they are hardest to believe.
:::
