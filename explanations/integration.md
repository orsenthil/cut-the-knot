---
game: A curve runs through a row of dots, and rectangles under it estimate the area beneath it. More, thinner rectangles give a closer estimate.
howToPlay: "Drag a dot up or down to bend the curve. Pick how each rectangle's height is chosen, slide the number of intervals, and tick Show integral to compare the exact area curve with the running sum."
---

The area under a curve is the limit of sums of rectangles. Bend the curve, switch the height rule and change how many rectangles there are, and watch the sums close in on the exact area.

## Six ways to choose a rectangle's height

Split the interval into `n` pieces of width `h = (b - a)/n`. On each piece pick one height and add up `h &times; height`: that is a [Riemann sum](wiki:Riemann_sum). The height can be the value at the left end, at the right end, at the midpoint, at a random point, or the smaller or larger of the two end values.

Careful with the last two: *Lower* and *Upper* are only the smaller and larger of the two *end* values, not of the whole piece. A curve that bulges between its ends can rise above both. At one interval the page's own curve does: both sums fall below the exact integral, so neither is a bound. On a piece where the curve only goes one way they do bracket it, and the test checks that for a constant curve all three agree.

## The exact integral, drawn as a curve

The red curve is `F(x) = &int;<sub>a</sub><sup>x</sup> f`, and the green staircase is the running total of the rectangles. The slope of `F` at `x` is `f(x)` itself: that is the [fundamental theorem of calculus](wiki:Fundamental_theorem_of_calculus), and the test checks it at hundreds of places. As the rectangles get thinner the staircase hugs the red curve. The midpoint error quarters every time `n` doubles, while left and right only halve - the test measures this on the page's curve.

The original applet's staircase was one rectangle ahead of its own sum: it added the first sample before drawing. This page draws the true running total.

## Why the curve is smooth

The curve is a [natural cubic spline](wiki:Spline_(mathematics)): a cubic on each piece, and the pieces meet with the same value, slope and curvature, with zero curvature at the two ends. The curvatures at the knots solve a tridiagonal system. Because each piece is a cubic, both the curve and its integral are computed exactly, not sampled: on one piece the area is `h(y<sub>i</sub> + y<sub>i+1</sub>)/2 - h&sup3;(M<sub>i</sub> + M<sub>i+1</sub>)/24`.

## Random is fair, not usually closest

The page says random selection "in most cases gives a better approximation". What is true: a random point is equally likely anywhere on its piece, so the average of the random sums is exactly the integral, for every `n` - no bias. What is not true: that it is usually closer. Its spread is wide, and the test finds the midpoint sum closer at every `n` it tries. Left and right err in opposite directions, and their average is much better than either: that is the trapezoid rule, and the test checks the errors cancel.

:::tip
Set the intervals to 1 and compare Lower and Upper with the exact integral: both can be on the same side. Then push it to 110 and watch the staircase settle onto the red curve.
:::
