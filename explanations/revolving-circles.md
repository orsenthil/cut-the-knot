---
game: Two rings of tiny diamond tiles sit around a dot, and the still picture can look as if it is turning; there is nothing to win.
howToPlay: Drag a coloured dot, or focus it and use the arrow keys, to move the centre or change a circle. Slide the bars to change the rings, tick a ring to hide it, and press Reset to start over.
---

Nothing in this picture moves, yet the two rings can seem to turn when you rock your head while watching the dot. The original [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RevolvingCircles.shtml) still embeds the Java applet this port follows. The logic test rebuilt all of its polygons from the bytecode and compared them with the port across the whole slider space.

## One tile from four corners

`Reset()` starts with a side of `A = 12`. Its small tile has horizontal and vertical half-diagonals `A/4` and `A&radic;3/4`; the two-tone tile around it uses `(A + ShadeW)/4` and `(A + ShadeW)&radic;3/4`. Those make a [rhombus](wiki:Rhombus) of side 12 when the division comes out even. The test checked all four sides and both diagonals over every shade, offset and gap.

There is a quirk in the applet: `(A + ShadeW)/4` is whole-number division, while `&radic;3` is applied afterwards. For ShadeW 5, 6 or 7 the two-tone tile is a parallelogram, not a rhombus, and ShadeW 4 through 7 all draw the same outer corner. The port keeps that behaviour rather than tidying it away.

## Two circles, many copies

The canvas is 400 by 300, so `R = min(width, height) &times; 7 / 20 = 105`. One ring of tiles is centred at radius `R + DR &minus; DF` and the other at `R + DR`; the gap between them is always the slider value DF. `DrawIShape` and `DrawEShape` copy each tile by a [rotation](wiki:Rotation_(mathematics)) of `2&pi;i/N` about the centre, with N from 20 to 45 inside and 20 to 65 outside. A 10-by-10 dark dot marks the middle. The test verified the counts, the angles, the radii and that every copy is a true rotation of the first one.

The small tiles in the two rings lean opposite ways about their local centres. That is the important geometry of the [Pinna&ndash;Brelstaff illusion](wiki:Pinna-Brelstaff_illusion): with the eyes fixed on the middle, moving towards or away from the picture makes radial growth ambiguous with sideways motion, and each ring seems to turn, in opposite directions.

## What the page gets right, and what it misspells

The page says the effect was found in 1999 by "B. Pinna and G. Grelstaff". The discovery date is the one given in later accounts, but the collaborator's name is *Brelstaff* (Gavin J. Brelstaff); the pair published it in *Vision Research* in 2000. The page also calls it a "recent discovery" &mdash; true when it was written, not now. The page states no formula or minimum to check.

Its observation that the illusion survives with only one circular arrangement is supported by the applet's two independent switches: Inner and Outer can be ticked separately, so either ring can stand alone. Whether a viewer still sees the turning with one ring is a question about vision, not something a logic test can settle; the port just lets you try it. The "light" switches swap the two tile shades and are greyed out when their ring is hidden, exactly as in the applet.

## Modern additions

The sliders keep the applet's usable ranges, 20&ndash;45 and 20&ndash;65 tiles, shade 4&ndash;11, offset 0&ndash;38 and gap 30&ndash;75, obtained from the old scrollbars' `value, visible, minimum, maximum` settings. The three draggable dots, the optional guide [circles](wiki:Circle) and the Reset button are additions for exploration; the original had only scrollbars and checkboxes and a fixed middle dot.

:::tip
Hide the outer ring, set the inner tile count to 20, then slide it to 45: the pattern changes a lot, but the dot in the middle never moves.
:::
