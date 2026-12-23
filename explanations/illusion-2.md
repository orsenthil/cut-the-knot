---
whatItShows: Two sheets of slanted stripes overlap, and the square in the middle seems to twist and bulge although every stripe is straight.
howToPlay: Move the three sliders or tick the two boxes to change the picture. Press Reset to go back to the original.
---

Every edge in this picture is straight, and every stripe is an exact copy of the one before it: the same parallelogram, shifted sideways. Yet the square in the middle seems to lean the other way and the whole picture seems to twist. The applet draws one striped sheet, then a smaller copy of the very same sheet over the middle, slanted the opposite way. Your eye does the rest.

## One stripe, repeated

Let the slant be `&theta;` degrees and the board `W &times; H`. A stripe is a [parallelogram](wiki:Parallelogram) with horizontal top and bottom edges `Width` long, and sides that lean `dx = round(2H / tan &theta;)` across the board's full height `2H`: from `-H` above the top edge to `H` below the bottom. The next stripe starts `Dist + Width` further right, and the applet keeps drawing while the stripe's left edge is at most `W + |dx|`. So the whole picture is fixed by three numbers: Dist, Angle and Width.

> The gap between two neighbouring stripes is exactly `Dist` at every height: the stripes never touch, and none is bent.

The logic test compares each drawing with a second transcription of the applet's `DrawLines` bytecode: all 73 slants, all 45 gaps &times; 40 widths, 3000 random settings, and every stripe's parallelogram shape.

## The second sheet, three fifths of the way

After the big sheet the applet makes an image `3W/5` by `3H/5` (integer division), paints the same pattern into it, and lays it centred over the middle: on a 400&times;300 board, a 240&times;180 window at (80,&nbsp;60). The small copy is drawn with the same formula and the same board height as the big one; it is only clipped to the window. With *Same direction* unticked the slant is negated for that second pass, so the two families cross; ticking the box keeps the same slant and the crossing disappears. *White/Black* swaps the two colours.

## What the eye adds

Where two slanted families cross, each corner suggests a tilt, and the eye adds the little tilts up into a big one: the middle square looks rotated and the edges look bent. This is the family of the [Z&ouml;llner illusion](wiki:Z%C3%B6llner_illusion), and it is an [optical illusion](wiki:Optical_illusion), not a fact about the drawing. Nothing in the picture is measured as bent, because nothing is: the test checks every edge is straight.

## From the applet to this page

The applet's own cut-the-knot page is gone: `.../Curriculum/Geometry/Illusion2` answers 404, and the Wayback Machine has no copy of its content. So this port is read from the bytecode in `classes/Illusion2.zip`, and the byline points at the site's visual illusions index instead. Two harmless leftovers of the original code: the canvas's `Side` field is set to 100 and never used, and `reset()` computes `min(width, height)/3` and throws it away. The three scrollbars are `Scrollbar(0, 20, 5, 1, 50)`, `(0, 45, 8, 15, 95)` and `(0, 10, 6, 5, 50)`; AWT keeps a value between the minimum and maximum minus the visible amount, so the sliders here run 1&ndash;45, 15&ndash;87 and 5&ndash;44. The applet's fixed grey, white and black are replaced by the site's theme colours, with the same light/dark roles. There is no win or loss, as in the applet.

:::tip
Set the slant near 87&deg; and the gap to 1, then tick *Same direction*: the crossing disappears and the twist with it. Untick it and the square starts to lean again.
:::
