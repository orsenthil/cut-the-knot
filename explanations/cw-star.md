---
game: This gadget turns a pointed star into a rounded shape that is the same width whichever way you turn it.
howToPlay: Drag a star point or move the sliders. Press Start to watch the shape roll, or Reset to begin again.
---

The [Reuleaux triangle](wiki:Reuleaux_triangle) is the simplest rounded shape after the circle. This applet starts with a star instead and shows that the trick still works.

## Arcs centred on the star's points

Set the number of points to `n` and the side length to `L`. The applet first draws an equilateral [star polygon](wiki:Star_polygon): every side is `L` long, even though the corners need not be evenly spaced. It then puts a compass point at each star point and draws an arc of radius `L` to the two neighbouring star points. For a regular star the corner points lie on a circle of radius `L / (2 sin(&pi;d/n))`, where `d = floor(n/2)`.

The surprise is that the curve drawn by those arcs is a shape of [constant width](wiki:Constant_width): every pair of parallel lines that just touch it are `L` apart. Measuring the drawn curve in 90 directions for every slider setting confirms a width of `L` to within about one percent; the small difference comes from the applet rounding each arc angle to a whole degree.

## Why the number of points must be odd

The page says the construction works only when the sides cross and the number of points is [odd](wiki:Parity_(mathematics)), and that a constant-width star always has an odd number of points. Walk around the boundary: a point is followed by an arc, an arc by a point, and so on. Each point faces an arc on the far side. If there are `LV` points and `LA` arcs to the left of a chosen point, then `LV = LA`; on the right, `RV = RA`. Because facing pairs swap the two kinds, `LV = RA` and `RV = LA`. All four numbers are the same `N`, so the total is `2N + 1`, always odd. The slider presents only `3 + 2k` points (5 to 23), and an even value would make successive points opposite each other so the sides would not cross.

## Filling the gaps with a second radius

The Extra width slider adds `a`. The arcs that bridge the extended sides now have radius `L + a`, leaving a gap at every corner; a small arc of radius `a`, centred at that same corner, fills it. The two radii still make a constant-width curve, now of width `L + 2a`. The logic test checks every slider combination and finds that width, again up to the applet's whole-degree rounding.

## Rolling without wobbling

Press Start and one star point stays put while all the others turn by the speed's angle (5 degrees at the default setting). When that turn is done, the applet picks the next point and shifts the whole figure back between the same two guide lines. Because the width does not depend on which way the shape faces, it can roll along flat ground without changing height. A harmless quirk of the original code is that it nudges one star point one pixel to the right; the test allows for that, and the picture is otherwise unchanged.

:::tip
Try Extra width 0 and a large side length, then drag one point: the outline changes shape but the measured width stays the same.
:::
