---
whatItShows: A smooth curve through every dot, with its slope and its running area drawn from the same points.
howToPlay: Drag a dot up or down (or focus it and use the arrow keys), and click the curve to add a point. Tick the boxes to show the slope, the area, a tangent, or the shading.
---

Eleven points fix one special curve, and from that one curve you can read a slope and an area. Move a point and watch which graphs change, and where.

## A curve that passes through every point

A [spline](wiki:Spline_(mathematics)) is a curve made of simple pieces joined smoothly. This one is a *natural cubic spline*: between each pair of neighbouring points the piece is a cubic, a polynomial of degree at most three, and at every point the pieces agree on the value, the slope and the curvature. &ldquo;Natural&rdquo; fixes the two open ends: the curvature there is zero. The logic test checks all of this numerically: the curve passes through every point, both ends have zero curvature, and the joins are smooth.

## The second derivatives solve a small system

Write `h<sub>i</sub>` for the gap between point i and point i+1, and `M<sub>i</sub>` for the curvature (the second derivative) at point i. Matching the slopes at each inner point gives one equation per point:

> `h<sub>i-1</sub>M<sub>i-1</sub>/6 + (h<sub>i-1</sub>+h<sub>i</sub>)M<sub>i</sub>/3 + h<sub>i</sub>M<sub>i+1</sub>/6 = (y<sub>i+1</sub>-y<sub>i</sub>)/h<sub>i</sub> - (y<sub>i</sub>-y<sub>i-1</sub>)/h<sub>i-1</sub>`

With `M = 0` at the two ends that is a tridiagonal system: as many equations as unknown curvatures. It always has exactly one solution, so once the points are fixed the curve is unique. The applet solves it by elimination, and the port's test compares its answer with the applet's own method on every point set it tries.

## Slope and area from the same curve

The derivative graph is the slope of the spline at every x. The integral graph is the area under the spline from the first point to x, and by the [fundamental theorem of calculus](wiki:Fundamental_theorem_of_calculus) its slope at x is the spline's height there. That is why the tangent line follows the derivative graph, or the integral graph, depending on which one you show.

## Where the eleven points start

The applet's first picture puts eleven points on the [parabola](wiki:Parabola) `y = 25/3 - x<sup>2</sup>`, with x from -5 to 5, and draws the natural cubic spline through them. The page says the graph passes &ldquo;at the outset through 11 points&rdquo; and that points are added when you try to drag the graph between existing points: both are what the code does. One quirk: the applet's y axis points down the screen, so a bigger value is drawn lower; the derivative and the integral use the same axis, so how they relate to the curve is unchanged.

:::tip
Drag the middle point far up and turn on Show derivative: the slope graph crosses zero at the same x as the curve's highest point. Then turn on Show integral and watch its slope agree with the curve's height.
:::
