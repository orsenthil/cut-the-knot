---
game: A rod slides with one end on each of two crossing tracks, and a pink point on the rod draws a curve; there is nothing to win or lose.
howToPlay: Drag an end along its track to slide the rod and trace the curve, or drag the pink point along the rod to change the curve. Focus any dot and use the arrow keys (Shift for bigger steps).
---

A rod slides so that one end stays on a sideways track and the other on an up-and-down track, the two crossing at the centre. A point fixed on the rod is carried round a curve every time the rod slides, and the surprise is that the curve is always an [ellipse](wiki:Ellipse) — a special one when the point is in the middle of the rod. This kind of sliding rod is an old drawing tool, a trammel.

## Why the point runs round an ellipse

Put the centre at `(0, 0)`. Let the sideways end be `A = (a, 0)` and the up-and-down end be `B = (0, b)`. The rod has a fixed length `L`, so

> `a&sup2; + b&sup2; = L&sup2;`.

Now let the drawing point `P` be a distance `d<sub>0</sub>` from `A` and `d<sub>1</sub>` from `B`, with `d<sub>0</sub> + d<sub>1</sub> = L`. On the rod, `P` is the fraction `d<sub>0</sub>/L` of the way from `A` to `B`, so its coordinates are

> `P = ( (d<sub>1</sub>/L) a, &nbsp; (d<sub>0</sub>/L) b )`.

Divide the squares by the squares of the two distances and add:

> `x&sup2;/d<sub>1</sub>&sup2; + y&sup2;/d<sub>0</sub>&sup2; = (a&sup2; + b&sup2;)/L&sup2; = 1`.

That is the equation of an ellipse. Read it carefully, because the two distances swap sides: the half-axis along `A`&rsquo;s track (sideways here) has length `d<sub>1</sub>`, the distance from `P` to the far end `B`, and the half-axis along `B`&rsquo;s track has length `d<sub>0</sub>`. The status line under the board reports exactly those two numbers. The [foci](wiki:Focus_(geometry)) of the curve lie on the longer axis, at distance `|d<sub>1</sub> &minus; d<sub>0</sub>|` from the centre, so moving `P` along the rod moves the foci as well as stretching the curve.

## The circle in the middle, and when there is no curve

When `P` is the midpoint of the rod, `d<sub>0</sub> = d<sub>1</sub> = L/2`, the equation above becomes `x&sup2; + y&sup2; = (L/2)&sup2;`: a [circle](wiki:Circle). That is the familiar fact that the midpoint of the hypotenuse of a right-angled triangle stays the same distance from the right angle — here the right angle is at the centre, the hypotenuse is the rod, and half the hypotenuse is the radius.

This holds only when `P` lies strictly between the two ends and each end stays on its own track. Slide `P` all the way to `A` and it simply runs back and forth along the sideways track; slide it to `B` and it runs along the other track. In either case there is no curve — just a segment walked to and fro. The same warning applies if both ends were ever on the same track: then the whole rod lies along that track and `P` never leaves the line. Ends on their own tracks, and `P` strictly between them, is exactly the case the equation above describes.

## Skew tracks, and a point off the rod

The tracks do not have to be at right angles. This holds when the two tracks are straight lines that meet, at any angle: the point still runs round an ellipse, now tilted, whose axes are no longer along the tracks. The reason is that as the rod turns, every point fixed to it can be written as a fixed combination of the rod&rsquo;s direction and the direction turned through a quarter turn — in symbols, `alpha&middot;(cos t, sin t) + beta&middot;(&minus;sin t, cos t)` — and a fixed linear change applied to the unit circle always gives an ellipse.

For the same reason the point need not be on the rod at all. Fix a point anywhere relative to the rod — the third corner of a fixed triangle built on the rod will do — and it is still such a combination, so it still traces an ellipse as the ends slide. Drawing ellipses this way, with the point off the pins, is credited to Frans van Schooten in the seventeenth century.

## Whole units on the board

The picture places its dots on whole units, so what you see is the perfect geometry rounded to the nearest unit. The rod starts a little under its true length (about 115.6 units for a 116-unit rod), and as the rod slides step by step the drawing point stays within about a unit of the ideal ellipse — the quantity `x&sup2;/d<sub>1</sub>&sup2; + y&sup2;/d<sub>0</sub>&sup2;` stays within a tenth of 1, and much closer for the midpoint circle. Turning on *Show ellipse guide* draws the ideal curve for the current position of `P`, so you can judge the trail against it.

:::tip
Drag `P` about a quarter of the way along the rod from `A`, turn on the guide, and slide `A` right across its track and back: the pink trail should hug the dashed ellipse, wider than it is tall. Then drag `P` back to the middle and slide again to watch the ellipse fatten into the circle.
:::
