---
game: "This is a drawing to explore: one unbroken line winds through every small square of a grid."
howToPlay: Press the numbered switches to change the path, tick Curve or Maze, then press Refine or click the picture. Focus the picture and press Enter to refine with the keyboard.
---

A Peano curve is one unbroken line that passes through every point of a square. The applet shows its polygonal stages: at each stage the line visits the middle of every small square, and finer stages are made by shrinking and turning copies of the same path. The nine switches choose those copies.

## Nine squares, two S shapes

At the coarsest stage the line walks through the centres of a 3 by 3 grid in the order `up, up, right, down, down, right, up`. The applet stores that walk as the digit string `22100122`: 0 means down, 1 right, 2 up, 3 left. Its eight strings (`Strings[direction][variant]`) give two different S-shaped walks for each directed diagonal of the square, exactly as the page says. The logic test starts each of the eight strings at every corner and confirms that just one corner makes it visit all nine cells and end at the opposite one, with two strings for each diagonal. That is the first claim on the page, and it holds.

## The same mirror at every depth

Each refinement replaces one digit of the walk by nine pieces, each a rotated or [reflection](wiki:Reflection_(mathematics)) of the smaller walk chosen by one of the nine switches. The page says that if the piece in square 3 is a reflection of the one in square 6 in `x` at the second step, the same is true at every step. This holds: with switches 3 and 6 equal, the core gives `piece3 = reflectInX(piece6)` at every level; with them different it gives a one-quarter turn instead. All 512 switch settings were checked at the first two refinements.

## How many curves?

The page says there are 272 distinct curves. For the full family this is right: the nine switches give `2⁹ = 512` walks, 32 of them are palindromic and so already have [central symmetry](wiki:Symmetry), and the other 480 pair up under a half-turn. Thus `(512 − 32)/2 + 32 = 272` essentially different walks; the test checks the pairing on every setting. *Correction:* in this applet switch 1 also chooses the base S shape, so switching all nine boxes at once draws the very same picture. Its 512 settings make only 256 different curves, and the half-turn of one of them need not be among them. The 272 count belongs to the general family described on the page, not to the applet's wiring.

## What changed from the original page

The [space-filling curve](wiki:Space-filling_curve) page no longer embeds PeanoComplete: its applet tag is commented out and a Wolfram Demonstration and a screenshot stand in for it. A 2017 Wayback capture still shows the live applet with its nine checkboxes, Curve and Maze boxes, and click-to-refine, which this port keeps. The applet's reach depends on its pixel size; this SVG uses a small board so the walk cycles through orders 1 to 3 instead of the original's 1 to 5. Its maze walls were painted in the background colour to cut gaps; here they are guide lines on the same coordinates. The applet's unused `Dirs` array is kept in the core as a harmless leftover.

:::tip
Turn switches 3 and 6 together, then refine: the two matching pieces stay mirror images at every depth. Turn just one and watch the mirror become a turn.
:::
