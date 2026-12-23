---
game: Straight blue bands can look bent when other straight lines cross them; here there is nothing to win, just a picture to play with.
howToPlay: Move the three sliders to change the fan, the gap and the blue bands, or drag the dot on the top band. You can focus that dot and use the arrow keys too.
---

The two blue bands look as though they bow away from the middle. Look closely and you will not find a single curved stroke in the whole picture. This page follows the original Java applet, whose bytecode still draws only straight segments.

## What the page says, and what a test can check

The [Hering illusion](wiki:Hering_illusion) is named for the German doctor [Ewald Hering](wiki:Ewald_Hering), who described it in 1861. The cut-the-knot page also says the [Orbison illusion](wiki:Orbison_illusion) is a variant and the [Wundt illusion](wiki:Wundt_illusion) gives a similar but inverted effect. Those are claims about what people see and about history, so a logic test cannot prove them; the dates and the family of illusions are recorded on the linked pages. The live cut-the-knot page no longer runs the Java applet: it offers a Wolfram Demonstration instead and keeps a still image of the old picture. This port takes its rules and options from the original applet's bytecode and from that page. What the test *can* check is the geometric claim behind the trick: every stroke is a [straight line](wiki:Line_(geometry)).

## The fan all meets in the middle

With `N` fan lines the applet steps `d = 3 &times; Width / N` and draws, for `i = 0, 1, &hellip;, N`, from `(round(-Width + d&times;i), 0)` to `(round(2&times;Width - d&times;i), Height)`. That is `N+1` lines, one more than the slider says — a harmless quirk kept here. At half the height each line sits at the average of its two ends, which is the middle of the canvas. On this 480-unit board the rounded ends give exactly that middle for every slider value; on some other widths they miss it by one pixel. When `N = 0` the loop is skipped, so no fan is drawn and there is no division by zero.

## Two bundles of blue lines

Let `y = (Height - Diff) / 2`, with Java's whole-number division. For every `w` from `-Width` to `Width` the applet draws a flat blue line at `y + w` and another at `Height - y + w`. So each bundle holds `2&times;Width + 1` lines, one unit apart. Their centres are `Diff` apart when `Height - Diff` is even, and one unit further apart when it is odd — the rounding is real, not a mistake in the port. The three slider ranges come from the applet's scrollbars: a Java scrollbar stops at `maximum - visibleAmount`, so the usable values are 0&hellip;45, 0&hellip;195 and 1&hellip;29.

## Straight lines, bowing eyes

The test compares the core with a second reading of the bytecode for all `46 &times; 196 &times; 29 = 261,496` slider settings on this board, plus every fan size on four other board sizes. Every one of those pictures contains only upright or flat strokes, the blue lines stay one unit apart, and the fan keeps aiming at the middle. It is the surrounding [optical illusion](wiki:Optical_illusion) that makes them look curved; one common explanation is that we overestimate the angles where the fan crosses the bands.

:::tip
Try setting the band gap to 0: the two blue bundles lie on top of each other and the bend disappears. Then put the fan lines at 45 and bring the gap back.
:::
