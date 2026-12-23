---
game: "This is a picture, not a game: move a point on a curved mirror and watch a ray from the bright spot bounce off it. There is nothing to win or lose."
howToPlay: Drag the point on the curve or slide the slider; you can also focus the point and press the left and right arrow keys (Shift for bigger steps). Tick the boxes to show the guiding lines and the tangent, and press Reset to start again.
---

This applet illustrates one idea from a [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParabolaMirror.shtml): a dish shaped like a [parabola](wiki:Parabola) sends every ray from its [focus](wiki:Focus_(optics)) out in the same direction. The live "Parabolic Mirror, Theory" page at `ParabolaMirror.shtml` has replaced its Java applet with a GeoGebra model; the applet itself still sits on the companion "Parabolic Mirror, Illustration" page at `ParabolicMirror.shtml`, which is the address credited below. The rules and the drawing here follow the Java applet.

## Three claims, checked all the way along the curve

The theory page says that a parabola is the set of points the same distance from the focus and the [directrix](wiki:Directrix_(conic_section)); that the [tangent](wiki:Tangent) at a point splits the angle between the segment to the focus and the segment down to the directrix; and therefore that a ray from the focus leaves parallel to the axis. The logic test walked all 511 slider settings from `-250` to `260`. The first two distances differ by at most `6e-14` board units on the smooth curve, and the two angles made with the tangent agree to the same precision. The drawn curve is rounded by the applet's integer division, so the plotted point can sit up to `0.98` units away from the exact curve; the claim is about the exact curve, not that rounding.

## Why the outgoing ray is straight up

The applet uses `A = 50`, a vertex at `(225, 300)`, a focus at `(225, 250)` and a directrix at `y = 350`. Writing `t` for the horizontal distance from the axis, the exact curve is

> `y = 300 - t² / (4A)`

so the distance to the focus is `sqrt(t² + (50 + t²/(4A))²) = 50 + t²/(4A)`, exactly the distance down to the directrix. The tangent has slope `-t/(2A)`, and reflecting the focus in that tangent lands at `(225 + t, 350)`: the point directly below P on the directrix. The tangent is therefore the perpendicular bisector of that pair, which is another way to say it splits the angle. Reflecting the incoming ray in the same line sends it straight upwards, parallel to the axis. The tangent also crosses the axis at `(225 + t/2, 300)`, the orange arc's target in the drawing.

## Controls, and two faithful quirks

The scrollbar runs from `-250` to `260`, starts at `120` and has a page step of `10`. The two checkboxes only show or hide the axes and the tangent. The applet makes P and PT movable-looking points but never registers a mouse listener on the canvas, so neither can actually be dragged; this port adds a focusable handle on P that changes the very same integer `t`, plus a Reset button for a fresh picture. At `t = 0` the tangent is flat and its meeting point with the axis falls exactly on P, so the angle arcs are undefined and are hidden here. At the slider extremes the old canvas cut P off above its top edge; the SVG leaves a margin so the point stays visible. The four arc radii `20, 25, 30, 35` and the integer `t*t/4/A` rounding are kept.

:::tip
Try ticking *tangent*, then drag P from one side of the axis to the other: the two purple arcs stay equal while the green reflected ray always points straight up. At the vertex, watch the arcs disappear.
:::
