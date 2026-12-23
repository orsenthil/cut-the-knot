---
game: Pick a starting place on the curve and watch straight lines walk you down to where the curve crosses the line in the middle.
howToPlay: "Click anywhere on the picture to choose where to start (click again to clear). Change how many steps to draw. Tick \"Show points\" to see little squares you can drag to bend the curve."
---

Newton's method turns "solve `f(x) = 0`" into a string of easy problems: where does a straight line meet the axis? The surprise is how fast it works when it works, and how badly it can fail.

## The tangent trick

At `x<sub>n</sub>` the [tangent](wiki:Tangent) to the graph is `y = f(x<sub>n</sub>) + (x - x<sub>n</sub>) f'(x<sub>n</sub>)`. It meets the axis at `x<sub>n+1</sub> = x<sub>n</sub> - f(x<sub>n</sub>) / f'(x<sub>n</sub>)`. On this page the curve is a cubic spline through eleven points, and its slope at each point is the spline's own derivative.

## Square roots

With `f(x) = x&sup2; - N` the step becomes `x<sub>n+1</sub> = (x<sub>n</sub> + N/x<sub>n</sub>)/2`, the average of a guess and `N` divided by the guess: Heron's method. The table above reproduces the page's figures to the last digit (1, 1.5, 1.4166666666666665, 1.4142156862745097, ...), and the fractions 3/2, 17/12, 577/408 are exact. After the first step every guess is at least `&radic;N`, by the arithmetic-geometric mean inequality.

## How fast, and when it fails

For `x&sup2; - N` the error obeys exactly `a - x<sub>n+1</sub> = -(a - x<sub>n</sub>)&sup2; / (2x<sub>n</sub>)`, so each step roughly squares the error: about twice as many correct digits each time. In general the factor is `M = -f''(a) / (2f'(a))`, and the page says the start must satisfy `|a - x<sub>0</sub>| &lt; 1/|M|`. The test shows that this is a good rule of thumb near the root but not a guarantee: for `x&sup2; - 2` the bound is 2.83, yet a start at -1.3, which is inside it, goes to the other root, `-&radic;2`. Near a flat part of the curve the tangent is nearly level and the next point is thrown far away (try starting near the top of the hump), and for `x&sup3; - 2x + 2` a start at 0 bounces between 0 and 1 forever.

:::tip
Start at x = 4.5 with 4 steps and watch the points pile up at the crossing. Then start near x = 0.6, the top of the hump.
:::
