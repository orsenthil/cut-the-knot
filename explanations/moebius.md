---
game: Join the ends of a paper strip after a half turn and see how one side becomes the whole band.
howToPlay: Drag the band to turn it, or move the Turn dot with the arrow keys. Change the numbers, hide a patch with a right-click, or press Spin.
---

The surprise is that joining a strip after one half turn brings the ends together with their two faces swapped. There is then only one side to the whole band, and a pen can reach every patch without crossing an edge.

## Building the band

The old applet puts patch `j` across the strip at distance `v = -L/2 + Lj/M` from the middle. Around the circle it uses `theta = 2*pi*i/N` and twists by `phi = pi*H*i/N`, so the [M&ouml;bius strip](wiki:M%C3%B6bius_strip) is just the case `H = 1`. At the seam `phi` has grown by `pi*H`: an odd number of half turns sends cross-strip index `j` to `M-j`, while an even number sends it to `j`. That one reversal is the whole trick.

## Follow the middle with a pen

The page asks you to draw the midline without lifting the pen and to check that the line appears on both sides. This test confirms it: for every odd `H` from 1 to 9 the band has exactly one edge curve, and the centre line needs `2` laps to come back to the same side; for every even `H` it has two edge curves and closes after `1` lap. So the claim is about the [parity](wiki:Parity_(mathematics)) of `H`, not its size. The page also says a left click stops the rotation, but the Java code starts with animation off and an empty click handler; here a left click stops the optional Spin, and dragging always turns the band.

## Cuts and knots

The page says that cutting gives unexpected results. Cutting along the centre of an odd band makes one longer band with `2H` half turns; an even band makes two separate bands with `H` half turns each. With three half turns, the edge winds twice around while twisting three times, a `(2,3)` torus knot, which is the [trefoil](wiki:Trefoil_knot) in the page's last picture. The two sample pictures are `H = 1` and `H = 2` with `M = 3` and the middle layer hidden; the Reset button starts at the applet's own `H = 1, N = 25, M = 1`.

:::tip
Try `H = 1` and `H = 2` with `M = 3`, remove the middle layer each time, and watch how the two shapes differ.
:::
