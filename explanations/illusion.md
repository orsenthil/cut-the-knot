---
game: Slanted lines run behind upright stripes and seem to break into pieces, but they are really straight. There is nothing to win.
howToPlay: "Drag the two dots or move the four sliders to change the lines and stripes. Press \"Lift the bars\" to see what is hidden, or focus a dot and use the arrow keys."
---

Press "Lift the bars" and the slanted lines carry on through the stripes. The picture never bent: the stripes only cover the middle. This is the same trick as the better-known straight-line version of the [Poggendorff illusion](wiki:Poggendorff_illusion).

## The claim, word for word

Bogomolny's page says: <q>Parallel lines appear to break the transversals off. The closer the inclination of the lines in the two families, the more pronounced is the effect.</q> That is the claim kept here. The stripes and slanted lines are [parallel](wiki:Parallel_(geometry)) families, and the parts hidden behind a stripe lie on the very same line as the parts you can see. The words *appear* and *more pronounced* are about [perception](wiki:Visual_perception): no coordinate can measure how strong the effect feels, so the check does not pretend to. The page cites *The Mind's Eye* (Scientific American, 1986).

## Two families of straight lines

The applet's slanted lines all share one slope. Let `t = Dist / tan(&theta;)`, where `&theta;` is the slant in degrees. Each line has ends `(x + t cos&theta;, 151 &minus; t sin&theta;)` and `(x &minus; t cos&theta;, 151 + t sin&theta;)` when it is drawn at the board's middle height, so its slope is `&minus;tan&theta;`. A fresh line starts every `Dist / sin&theta;` units along the board, and each start makes three almost overlapping lines. The upright stripes are filled rectangles `Space` apart, each `2 &times; trunc(Width/2)` units wide and as tall as the board.

> The angle between the two families is `|90 &minus; &theta;|` degrees. It falls by one degree for each degree you add to the slant, reaching zero when the slant is 90&deg;.

The logic test compares every line and stripe with a second transcription of the applet's `DrawLines`, `DrawLine` and `DrawOcclusion` bytecode: all 76 slants with all 46 gaps, all 81 stripe gaps with all 86 widths, and 4,000 more settings. In every case the clipped ends are the same and the hidden and visible pieces lie on one line.

## What changes, and what does not

The four controls are the applet's four scrollbars: line gap 5&ndash;50, slant 15&ndash;90&deg;, stripe gap 20&ndash;100 and stripe width 5&ndash;90; they start at 20, 60, 50 and 30. The page sets a black foreground and a white background. The original repainted every 40 milliseconds even though nothing moved; here the SVG is redrawn only when a setting changes. Colours come from the site's own light and dark themes instead of the applet's fixed palette.

**Deviation from the applet:** the two dots stand in for the sliders on the slant and line gap, the bars can be lifted so you can check the geometry, and the original mouse and animation hooks (which changed nothing) are left out. The [optical illusion](wiki:Optical_illusion) itself is unchanged, and there is no win or loss, as in the applet.

:::tip
Set the slant to 90&deg;, where the two families have the same inclination, and then lift the bars. Now try 15&deg;: the lines are just as straight both times.
:::
