---
whatItShows: "A strip of paper with its ends joined after some half turns, drawn in perspective: an ordinary ring, the one-sided Möbius band, or a band twisted several times."
howToPlay: Drag the picture to spin it; click it to stop. Change the half turns, the patches along and across, or the width, switch between frame and solid, and right-click a patch to remove it.
---

A strip of paper, a half turn, a bit of glue: the [Möbius band](wiki:M%C3%B6bius_strip) is the most famous surface with only one side. This viewer is Alexander Bogomolny's applet ViewP from the cut-the-knot page [Möbius' Strip](https://www.cut-the-knot.org/Curriculum/Geometry/Moebius.shtml); the live page still carries the old `&lt;APPLET code="ViewP"&gt;` tag. Everything it shows is generated from the formula in its own bytecode: there are no shape data files.

## The strip, in coordinates

Number the patches along the strip `i = 0 … N-1` and across it `j = 0 … M`. The applet puts every point at

> `φ = 2πi/N&nbsp;&nbsp; t = πH i/N&nbsp;&nbsp; u = (L/M) j - L/2`
> `x = R (R/2 + u sin t) cos φ`
> `y = R (R/2 + u sin t) sin φ`
> `z = R u cos t`

with `R = 1`. The angle `φ` goes once round the axis while `t` turns the strip through `H` half turns, and `u` runs across the width `L`. With one half turn `t = φ/2`: after a full lap the strip has turned over, so it must be glued to itself upside down. With two, `t = φ` and it comes back the same way up. Each ring of points is a straight segment (a generator), which is why this is a [ruled surface](wiki:Ruled_surface).

## One side or two?

The strip has `N·M` patches and, before gluing, `N(M+1)` corners; after it, `2NM + N` edges and Euler characteristic `V - E + F = 0`. What changes with `H` is the gluing: the last ring joins row `j` to row `M-1-j` when `H` is odd and to row `j` when it is even. Follow the edge of the band and with odd `H` it is one loop going twice round (`2N` edges), while with even `H` there are two separate loops of `N`. One edge means one side: that is exactly `H` odd, the Möbius band. Paint one side of a patch and the paint walks to the other side after a lap.

## Spinning it and drawing it

Dragging builds up a rotation speed, and the applet keeps applying the same rotation matrix every frame, so the band coasts after the mouse is released; a click sets the speed back to zero. A rotation is `Rx·Ry·Rz`, applied as `v·M` to every point but the last, which is the pivot at the origin. The view is a [perspective](wiki:Perspective_(graphical)) projection with the eye at distance 3: a point at depth `z` is scaled by `3/(3-z)`. One fixed light at `(-0.2, -0.2, 0.4)` shades each patch by the dot product of its normal with the light, so the two sides of the band never share a shade at once.

The applet's renderer has two odd habits, kept out of this port: it culled the patches turned towards the viewer and drew the nearest first, so the far ones landed on top. This page draws every patch from far to near instead.

:::tip
Try one half turn with `#M = 3` in Solid and remove the middle row: the two rows left join at the seam into a band that goes round twice, so it has two edges again. Then try two half turns and follow each of the two edges.
:::
