---
game: This picture shows an oval, a special point called a focus, and a straight line called a directrix.
howToPlay: Drag the dot on the oval, or drag a corner dot to change its shape. You can also press a shape button or use the arrow keys.
---

An [ellipse](wiki:Ellipse) can be drawn in more than one way. Instead of using two special points, this page uses one point and one straight line, and watches how the two distances compare as you slide a point around the curve.

## The claim on the page

The original page says that an ellipse is the set of points `P` whose distance to a point `F` and distance to a line `d` are in a fixed ratio below one:

> `dist(P, F) / dist(P, d) = const &lt; 1`

Here `F` is a [focus](wiki:Focus_(optics)) and `d` is a [directrix](wiki:Directrix_(conic_section)). The logic test checks this for both focus/directrix pairs on about 200 ellipses at 24 points each: the ratio never changes along a curve and is always less than one. Red is `PF`, blue is `PD`, and the small triangle repeats those two lengths.

## Where the two lines sit

Write `a` for half the long way across and `b` for half the short way. The foci are `c = sqrt(a&sup2; &minus; b&sup2;)` from the centre along the long [axis of symmetry](wiki:Axis_of_symmetry), and the [eccentricity](wiki:Eccentricity_(mathematics)) is `e = c / a`. The matching directrix is `a / e` from the centre, on the far side of the focus. The test confirms that the line joining the foci is perpendicular to both directrices and that reflecting a point in it leaves the ellipse unchanged.

When the long axis runs up and down, swap `a` and `b`: the focus is below or above the centre and the directrix is horizontal. Press Wide ellipse and then Tall ellipse to see the switch. The strict inequality is right too: the test found `0 &lt; e &lt; 1` on every shape it tried.

## Two pairs, and the other ellipse page

The page says every ellipse has two focus/directrix pairs. They are mirror images in the middle of the ellipse and share the same ratio `e`; press Show the other pair to see the second dashed directrix. The sibling applet *Focal Definition of Ellipse* makes a different claim about the same curve: `PF + PF' = 2a`, the sum of the distances to both foci. Both statements hold here — the logic test checks the sum on the very same points — but this applet highlights the ratio and draws only one directrix at a time, while the focal one draws both focus segments.

## What changed from the Java applet

The original had no buttons or text messages: you dragged four little rectangle corners and the point on the curve. This page keeps those five draggable dots (now keyboard-friendly), adds shape buttons for touch screens, and keeps the red, blue and grey measuring lines. It also keeps two small quirks: when the rectangle is almost a square the applet stops recomputing the focus and directrix, and the corner triangle uses the original's odd `min(V0.x, V1.y) / 2` formula. Both are explained by the logic test rather than hidden. The added dashed line is only a guide to the second pair the page describes.

:::tip
Press Almost a circle, then Wide ellipse: watch what happens to PF / PD, and watch the rectangle of corner dots change shape.
:::
