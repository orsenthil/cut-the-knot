---
game: "This is a picture, not a game: four circles sit on the corners of a four-sided shape, and one of its triangles lights up when three circles cover it."
howToPlay: Drag a corner, or focus it and use the arrow keys. Move the sliders to change the circles, click inside a circle to hide or show it, or press Make them cover.
---

Four circles sit at the corners of a four-sided shape. If together they cover every bit of the shape, something surprising happens: three of them are already enough for one of the four triangles cut off by the diagonals. Drag the corners and watch the green triangle.

## The four circles and four triangles

The corners are `A`, `B`, `C` and `D`, and each [circle](wiki:Circle) is centred on one corner and goes out to its own radius. A [quadrilateral](wiki:Quadrilateral) has two [diagonals](wiki:Diagonal), `AC` and `BD`. They split it into four smaller pieces, but they also pick out four overlapping [triangles](wiki:Triangle): `ABC`, `BCD`, `CDA` and `DAB`. The question asks for just one of these to be covered by the three circles at its own corners.

## How the page decides "covered"

For a spot `p`, a circle centred at `X` with radius `r` contains it when the `distance(p, X) - r` is negative; a point exactly on the circle is not counted as inside, just as in the old applet. A triangle is covered when that number is at most zero for every spot in it and for at least one of the three circles. The drawing checks a fine grid of spots inside each shape. Because distance changes by at most the distance you move (a [Lipschitz](wiki:Lipschitz_continuity) bound of 1), a grid spacing `h` with largest value below `-h` proves covering everywhere, while a positive value proves a hole. That is why the status line can speak confidently instead of guessing.

## Why three circles are enough

The original problem notes that a check of a few cases settles it. Here is the heart of that check: if triangle `ABC` has a spot missed by circles `A`, `B` and `C`, the covering condition forces that spot to lie inside circle `D`. Doing the same for the other three triangles leaves only a short list of arrangements, and in each one some triangle is covered by its own three circles. The logic test checks all these arrangements numerically rather than relying on one picture: hundreds of near-tight covering configurations, plus a square, a rectangle, a tilted shape and a dart, all confirm the claim.

## What was ported

The four sliders keep the applet's range of 0 to 600 in steps of 5, starting at 120, 140, 160 and 180. Clicking inside a circle hides or shows it, exactly as the applet does, including the quirk that a click inside two overlapping circles flips both. The *Make them cover* button is a convenience added here: the applet only had the sliders, and this button chooses radii that satisfy the hypothesis so you can see the conclusion right away. No behaviour of the puzzle itself was changed.

:::tip
Press Make them cover, then hide one circle. Can you find a spot that is no longer covered? Put the circle back and see which triangle lights up.
:::
