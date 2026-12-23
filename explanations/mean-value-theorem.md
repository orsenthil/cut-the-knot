---
game: Two blue points on a curve are joined by a straight line. Slide the red point along the curve until its tangent line points the same way as the blue line. When it does, everything turns green.
howToPlay: Drag the red and blue points along the curve, or drag the small squares to change the curve. With the keyboard use the arrow keys on a focused point. Press Find c to jump to a place where the lines are parallel.
---

The curve here is a smooth [cubic spline](wiki:Spline_(mathematics)) through the eleven small squares: a function with a tangent everywhere, so the theorems apply to it.

## Rolle's theorem

Take two points on a curve at the same height, and join them: the line is horizontal. Between them the curve must turn round somewhere, and at the turning point the tangent is horizontal as well, so its slope is 0. That is [Rolle's theorem](wiki:Rolle%27s_theorem): if `f(a) = f(b)` then `f′(c) = 0` for some c between a and b. The test took thousands of random curves, found pairs of points at the same height on each, and found a point with slope 0 between them every time.

## The Mean Value Theorem

Tilt the picture so the line joining A and B is horizontal and Rolle's theorem is what you get. In general: `f′(c) = (f(b) − f(a)) / (b − a)` for some c in (a, b). The page's proof subtracts the secant line `g(x) = f(a) + [(f(b) − f(a))/(b − a)](x − a)` from f. The difference f − g is zero at both ends (the test checks it) and Rolle's theorem gives a point where its slope is 0, which is exactly the equation. The test checked, for 4,000 random curves and random intervals, that at least one such c exists and that every point the page finds really has the secant's slope.

## How many such points?

The theorem only says there is at least one. In the test more than half of the random curves had two or more (up to nine). Drag the small squares to make the curve wavy and press Find c repeatedly: it jumps from one to the next. And the position of c is not given by a formula: that is why the theorem is called one of pure existence. A form that is more useful in practice, due to Dieudonné and Boas, bounds the change: `|f(b) − f(a)| ≤ M (b − a)` if the slope never exceeds M in size, which the test also verified.

:::tip
Turn the curve into a flat line by dragging all the squares to the same height. Where is c then? Then lift just one square. What changes?
:::
