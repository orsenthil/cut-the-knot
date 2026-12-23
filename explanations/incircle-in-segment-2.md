---
game: Move the two dots to change a chord of a big circle, and watch the green circle that fits between the circle and a straight line.
howToPlay: Drag M or C, or focus a dot and use the arrow keys. Tick Hint for the extra construction lines, and press Reset or New diagram to start again.
---

Move `M` around the big circle or `C` inside it. The blue chord, the green line and the green circle all change, but the green circle always touches both the big circle and the green line. That is no accident: the whole picture is one [inversion](wiki:Inversion_(mathematics)).

## Inversion turns the big circle into a line

Inversion in a circle centred at `M` with radius `d` sends a point `P` to the point `P'` on the ray `MP` with `MP &times; MP' = d<sup>2</sup>`. Here the applet chooses `d<sup>2</sup> = MC &times; ML3`, where `L3` is the other end of the chord through `M` and `C`. So `C` and `L3` swap places.

A circle through the centre of inversion becomes a straight line. The big circle passes through `M`, so its image is the green line; and because `L3` is on the big circle, its image `C` is on the green line. The line is perpendicular to `OM`, at distance `d<sup>2</sup> / (2R)` from `M` (with `R` the big radius).

## The circle that touches both

The green circle's centre is where the radius `O L3` meets the perpendicular to the green line at `C`, and its radius is the distance from there to `C`. Two consequences, both checked by the port's logic test on hundreds of configurations:

- it touches the big circle at `L3` and the green line at `C`;
- it is orthogonal to the inversion circle: `ML9<sup>2</sup> = d<sup>2</sup> + r<sup>2</sup>`, where `L9` is its centre and `r` its radius.

Orthogonal means the inversion leaves it alone: its image is again a circle touching the big circle at `L3` and the line at `C`, and there is only one such circle. So the green circle is its own mirror image.

## A second inversion, and the hint

The applet also inverts in the circle centred at `L5`, the left end of the horizontal chord through `C`, with radius `L5 M`. The big circle becomes another line (dashed) and the green circle becomes another circle (dashed). Inversion keeps angles, so the two dashed images touch where the image of `L3` sits. Tick **Hint** to add three more objects the applet draws: the segment `M L5`, the circle centred at `M` through `L5`, and the line from `L12` (where the dashed line meets the horizontal through `C`) to the centre of the dashed circle.

This applet has no cut-the-knot page of its own: the site's sitemap lists *IncircleInSegment* and *IncircleInSegment1* but not 2, and the Wayback Machine never saved one. So the statements here are not quoted from a page; each one is checked in `porting/check-incircle-in-segment-2.mjs`. Two small changes from the Java applet: `M` is kept on the board while it is dragged, and the starting picture is fixed instead of random (New diagram brings the applet's random start back).

:::tip
Drag `M` to the bottom of the circle: then the green line is horizontal and the green circle touches the horizontal through `C` as well. Try `C` near the edge of the big circle.
:::
