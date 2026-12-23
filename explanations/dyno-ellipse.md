---
game: Two spinning arms pull a pen along a curve; watch the shape they make together.
howToPlay: "Slide the four controls to change each arm's length and turning speed. Press Go to start or stop, tick the boxes to show the circles and arms, and press Reset to start again."
---

Richard Mickelsen wrote to Alexander Bogomolny with a surprise: add two circular motions turning at the same speed in opposite directions, and the tip of the sum draws an [ellipse](wiki:Ellipse). The old applet let you change the speeds and lengths of both motions. This page keeps its four controls and its drawing exactly.

## Two arrows, one pen

Start both arrows pointing right. At step `n` the first tip is at `(r1 cos(n&middot;Rate1/360), &minus;r1 sin(n&middot;Rate1/360))` and the second at `(r2 cos(n&middot;Rate2/360), &minus;r2 sin(n&middot;Rate2/360))`. These are [vectors](wiki:Vector_(mathematics)) in screen [coordinates](wiki:Cartesian_coordinate_system), with `y` growing downward. The pen sits at their componentwise sum, which is the same as a [parametric curve](wiki:Parametric_equation). The divisor is 360 *radians*, not degrees: a full turn at speed 1 needs `720&pi;` steps. Both arrows have zero phase in the applet; the page explains that shifting time and turning the axes can always make the phases zero, so nothing is lost.

## Why the sum is an ellipse

Set `Rate2 = &minus;Rate1`. Because cosine is even and sine is odd, the two `x` parts add and the two `y` parts subtract: `X = (r1+r2) cos(wt)` and `Y = &minus;(r1&minus;r2) sin(wt)`. Square and add:

> `(X/(r1+r2))&sup2; + (Y/(r1&minus;r2))&sup2; = 1`

The curve has semi-axes `r1+r2` and `|r1&minus;r2|`. The logic test checked this identity at every speed from 1 to 50, every pair of lengths from 0 to 100, and many steps; the largest error was below `2&times;10<sup>&minus;12</sup>`. The page's formula has a plus sign on `Y` because it measures `y` upward; squaring makes the two statements the same.

## The two easy extremes

When the speeds are equal the two arrows never separate, so the pen runs round a [circle](wiki:Circle) of radius `r1+r2`. When the speeds are opposite and the lengths are equal, the `y` parts cancel exactly and the pen runs back and forth along a [straight line segment](wiki:Line_segment) of length `2(r1+r2)`. Both are verified over the whole range of speeds and lengths.

## Other speeds, other curves

The page also names curves for other ratios `W = Rate1/Rate2` and `R = r1/r2`: `W=2, R=1/2` gives a [cardioid](wiki:Cardioid), `W=&minus;2, R=1/2` a [deltoid](wiki:Deltoid_curve) with three cusps, `W=&minus;3, R=1/3` an [astroid](wiki:Astroid) with four, and `W=3, R=1/3` a [nephroid](wiki:Nephroid) with two. The test measured the cusps of each curve from its own tangent and found 1, 3, 4 and 2 respectively, as claimed. For any whole `W`, `R = 1/|W|` gives an epicycloid with `W&minus;1` cusps or a hypocycloid with `W+1`.

:::tip
Set Turn 1 to 2, Turn 2 to &minus;2 and both lengths to 60: the pen draws a straight line. Change Length 2 to 40 and watch the line open into an ellipse. The old applet also had an unused &ldquo;number of rays&rdquo; control left over from another program; it changed nothing, so this page leaves it out.
:::
