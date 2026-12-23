---
game: Two red blocks are exactly the same size, but the slanted lines around them make one look longer; there is nothing to win or lose.
howToPlay: Drag a block, or focus it and press the arrow keys (Shift for bigger steps). Move the sliders to change the lines and blocks, then press Reset to start over.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Ponzo.shtml) still embeds the Ponzo Java applet (checked November 2026). It makes one testable claim: the two red blocks are exactly the same size, yet they do not appear so. It gives no formula. This port keeps the applet's five sliders and its integer drawing arithmetic; the two draggable handles and Reset were added so you can explore the picture. The applet tag is 400 by 400, minus a 72-pixel control strip, so the drawing area here is 400 by 328.

## The claim: two equal rectangles

The applet's `Draw` method paints both blocks with the very same two numbers, so the page's "exactly the same size" claim is a fact of the drawing code, not a matter of opinion:

> `barWidth = trunc(400 × W / 100)`
> `barHeight = trunc(328 × H / 100)`
> `gap = trunc(400 × Gap / 100)`
> `x = trunc((400 − 2 barWidth − gap) / 2)`
> `y = trunc((328 − barHeight) / 2)`

The right block is drawn at `x + barWidth + gap` with those same width and height. Java integer division truncates towards zero, so `400 × 2 / 100 = 8` exactly, and odd settings never round up. The logic test transcribed the method a second time and compared both rectangles over all `101 × 101 × 101 = 1,030,301` width/height/gap settings, every line-count and spread pair, and 5,000 random pictures. No unequal pair appeared: dragging a block changes only where it sits, never its size.

## Why the lines make a difference

The guide lines are a fan. For line `i` the applet draws a segment from `(0, YL0 + LSide × i)` to `(400, YR0 + RSide × i)`, where `LSide = trunc(492 / (N − 1))` and `RSide = trunc((492 − Diff) / (N − 1))`. At the opening settings these are 20 and 3: neighbouring lines stand 20 board units apart at the left edge but only 8.78 units near the right block, and they meet at `(471, 164)`, just off the board. This converging [perspective](wiki:Perspective_(graphical)) gives the eye a [vanishing point](wiki:Vanishing_point) and makes the block nearer it look longer: the classic [Ponzo illusion](wiki:Ponzo_illusion). "They do not appear as such" is a claim about perception, so the test checks the geometry that causes it, not what any particular viewer sees.

## Sliders, quirks and additions

The five scrollbars keep their applet ranges: `N` 5–30, `Diff` 0–400, and `W`, `H`, `Gap` each 0–100, opening at 25, 400, 2, 60 and 30. For `Diff` from 0 to 12 the fan is parallel and no vanishing point exists; at `W = H = Gap = 100` the blocks are 400 by 328 and overhang the board. Both are faithful consequences of the integer code. The original has no draggable objects and no Reset, so the handles and button here are additions for exploring; they cannot change the equal sizes. The page credits Mario Ponzo in 1913 and mentions [other illusions](wiki:Optical_illusion) and the separate PonzoII applet; those are historical remarks, not formulas to check.

:::tip
Try setting Line spread to 0: the guide lines become parallel. Does the right block look the same size now? Then drag the two blocks side by side and compare them again.
:::
