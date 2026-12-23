---
game: A staircase drawn with no depth clues can look like it climbs, or like it descends.
howToPlay: "Move the sliders and the step count, and try each shading. Watch the stairs: they may flip direction."
---

The original page compares this to the Necker cube and the shifting cube: a staircase with no depth clues, which can be seen from two angles. In the family of the [Necker cube](wiki:Necker_cube), your brain can finish the same picture in two ways. Nothing here is won or lost; the sliders are for finding the settings where the flip is easiest to see.

## A ribbon that reads two ways

Every face is a [parallelogram](wiki:Parallelogram) with the same long side, so the picture is a ribbon of faces glued along their long edges, and the short side alternates between two steps. Start reading at one end and the first step of each pair is a riser and the second a tread; start at the other end and they swap. That is not a metaphor: the logic test walks the ribbon backwards with the steps reversed and checks that it rebuilds exactly the same faces. The two readings really are the same drawing.

## The numbers behind the picture

With `m = min(width, height)`, the applet computes `a1 = (m&middot;A1)/80`, `b1 = (m&middot;B1)/20`, `a2 = (m&middot;A2)/40`, `b2 = (m&middot;B2)/20`, `c = (width&middot;C)/2` and `e = (width&middot;E)/10`, each rounded down to a whole number. The ribbon starts at `x0 = (width &minus; N(b2+a1) &minus; c)/2`, `y0 = (height &minus; N(b1+a2) + e)/2`, so it is centred to within a pixel; the test checks that across the whole slider grid. Each step advances by `(a1+b2, b1+a2)`, so N steps are `N(a1+b2)+c` across and `N(b1+a2)` down. The sliders run 0 to 2 (the applet's scroll bars are 0 to 200, divided by 100) and N runs 1 to 10.

## Why the shading tips the balance

With no shading every face is just an outline. Shade #1 and Shade #2 fill every face, but darken opposite ones: #1 darkens the first face of each step, #2 the second. The outline is identical in all three modes, so the only thing that changes is which faces look like the tops of the steps. That is enough to make the staircase appear to turn over, the way the shaded faces of a cube decide whether you see it from above or below.

## What the test can and cannot check

The page says the staircase "can be seen from two angles" and that after staring at it "you'll have your perception shifted". Whether your eyes flip is not something a program can measure. What the logic test does measure: the reversed reading gives the same faces, the two shaded modes darken complementary faces, no two faces overlap over the whole slider grid, every face is a parallelogram, and at the starting settings no edge is horizontal or vertical and no corner is a right angle &mdash; there is genuinely no clue that would force one reading. The applet itself fakes the thickness of each edge by drawing five one-pixel lines, shifted only sideways or only up; this page draws one stroke of the same width on the same corners. It also sizes the picture from its AWT canvas (about 460 by 388 once the control panel takes its 72 pixels), where this page uses a fixed 460 by 460 viewBox; and it computes two points and a Mover object that it never uses, which are left out here.

:::tip
Start from the default picture, stare at one face and decide whether it is a top or a side, then switch between Shade #1 and Shade #2 without moving your eyes.
:::
