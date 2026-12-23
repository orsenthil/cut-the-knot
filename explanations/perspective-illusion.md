---
game: A red square sits on a fan of straight lines. The square never moves or changes size, yet it looks crooked.
howToPlay: Move the two sliders to change how many lines there are and how strongly they squeeze together on the right. Keep your eye on the red square.
---

A red square floats on a fan of straight lines. The square looks lopsided, as if it were leaning or wider at one end &mdash; but it is a perfect square, and the fan is made of ordinary straight lines. The two sliders change the fan, never the square. What is going on is that your eye believes the fan is a picture of depth.

## What the applet draws

On a canvas of width `w` and height `h`, the applet draws `N` lines from the left edge to the right edge. The left ends are evenly spaced with gap `LSide`; the right ends are evenly spaced with gap `RSide`:

> `LSide = ⌊(3h/2) / (N−1)⌋`
> `RSide = ⌊(3h/2 − Diff) / (N−1)⌋`

The first line starts at `YL0 = ⌊(h − LSide·(N−1))/2⌋` on the left and `YR0 = ⌊(h − RSide·(N−1))/2⌋` on the right, so each set of ends is centred. The red square has side `s = ⌊3·min(w,h)/5⌋`, sits centred at `((w−s)/2, (h−s)/2)`, and is drawn three pixels thick: three lines per side. Every division is an integer division, which is why the logic test can reproduce the applet's numbers exactly. At the applet's 400 by 300 canvas with `N = 25` and `Diff = 400`: `LSide = 18`, `YL0 = −66`, `RSide = 2`, `YR0 = 126`, and the square is 180 wide at (110, 60).

## The red square really is a square

The test takes the four corners from the drawn lines themselves and measures them in every one of the `26 × 401 = 10,426` settings of the two sliders: the four sides are equal, the angles are right angles, and the diagonals are equal. The square's size and place never change at all; only the fan behind it does. So the crookedness is not in the picture &mdash; it is in the reading of it.

The fan is a strong depth cue: lines that bunch together suggest a surface running away from you. Your brain treats the drawing as a scene in perspective, and on a slanted surface a square would *not* project as a square, so it quietly corrects the shape it thinks it sees. This is the same effect as the [Ponzo illusion](wiki:Ponzo_illusion): two objects of the same size on a drawing that suggests depth are seen as different sizes. The whole family is called an [optical illusion](wiki:Optical_illusion). The geometry can be measured; the seeing cannot.

## Where the lines meet: the vanishing point

At a distance `x` from the left edge, the gap between two neighbouring lines is `(LSide − RSide)·(1 − x/w)`. The gap shrinks to zero where

> `x = w·LSide / (LSide − RSide)`

which is the fan's [vanishing point](wiki:Vanishing_point). With the defaults it is at `400·18/16 = 450`, fifty pixels beyond the right edge. When `Diff = 0` the two gaps are equal, the lines are exactly parallel and horizontal, and there is no vanishing point at all. The bigger `Diff` is, the smaller `RSide` is, and the closer the vanishing point comes to the picture.

One quirk of the integer arithmetic: the sliders move by 1, but the gaps only change when a division crosses a whole number. With 25 lines the right gap stays at 18 for `Diff` from 0 to 18, and first drops to 17 at `Diff = 19`.

## What the page says, and what a test can check

The cut-the-knot page says: "Technically speaking, this is very much the Ponzo illusion, set in a less abstract framework", and "same size objects may appear as different if placed on a persective drawing". Both are statements about what people see, and no program can prove them. What the test does check, over the whole slider range, is the geometry that makes them plausible: the lines are straight, the gaps are exactly the ones the formulas give, the right-hand spread is never wider than the left, the lines are parallel exactly when `Diff` is 0, and the square is a square &mdash; unchanged &mdash; in every single setting.

The page about this illusion at cut-the-knot.org (Perspective2.shtml) now embeds a newer sibling applet, Perspective2, and Java applets no longer run in browsers at all. This port follows the bytecode of the original PerspectiveIllusion applet.

:::tip
Set Convergence to 0: the fan becomes a set of parallel horizontal lines and the square looks different again. Push it back to 400 and compare. Then raise Lines to 30 for the densest fan.
:::
