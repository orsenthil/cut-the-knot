---
game: Three circles touch each other around a triangle, and a fourth circle touches all three; watch where the three joining lines meet.
howToPlay: Drag the three dots, or focus a dot and use the arrow keys. Pick Inner circle or Outer circle to switch the fourth circle.
---

Move the three corners and every circle changes, yet the three lines keep meeting at a single spot. That spot has been given a name only quite recently: Eppstein's point.

## Circles at the corners

Write the side lengths as `a = BC`, `b = CA`, `c = AB` and the [semiperimeter](wiki:Semiperimeter) as `s = (a + b + c)/2`. The circle centred at A has radius `R_A = s &minus; a = (b + c &minus; a)/2`; the others are `R_B = s &minus; b` and `R_C = s &minus; c`. Those radii add in pairs to the side between the centres, so the three circles just touch. Their touching points on the sides are exactly where the triangle's [incircle](wiki:Incircle) touches those sides. The logic test checks the radii formula for every triangle it tries.

## The fourth circle

A circle's *bend* is `k = 1/R`. For four mutually touching circles, [Descartes' circle theorem](wiki:Descartes%27_circle_theorem) says

> `2(k<sub>1</sub><sup>2</sup> + k<sub>2</sub><sup>2</sup> + k<sub>3</sub><sup>2</sup> + k<sub>4</sub><sup>2</sup>) = (k<sub>1</sub> + k<sub>2</sub> + k<sub>3</sub> + k<sub>4</sub>)<sup>2</sup>`

So `k<sub>4</sub> = k<sub>1</sub> + k<sub>2</sub> + k<sub>3</sub> &plusmn; 2&radic;(k<sub>1</sub>k<sub>2</sub> + k<sub>2</sub>k<sub>3</sub> + k<sub>3</sub>k<sub>1</sub>)`: two answers, which the applet draws as Inner and Outer. The test checks both bends against the drawn radii. The page says one of them always touches the three internally, with a negative bend. That is true for the starting triangle, where the outer circle encloses the others, but *not always*: an obtuse triangle can give two externally touching circles, both with positive bends. This page keeps the applet's two choices and does not claim otherwise.

## Three lines, one point

Take the point where the fourth circle touches circle A and join it to the point where circles B and C touch; do the same for the other two pairs. [David Eppstein](wiki:David_Eppstein) observed in 2001 that these three lines are [concurrent](wiki:Concurrency_(geometry)). They pass through

> `M = (k<sub>A</sub>A + k<sub>B</sub>B + k<sub>C</sub>C + k<sub>S</sub>S) / (k<sub>A</sub> + k<sub>B</sub> + k<sub>C</sub> + k<sub>S</sub>)`

where `S` is the fourth circle's centre and `k<sub>S</sub>` is its signed bend. The test checked this for both circles, over a grid and two thousand triangles, and the three lines met at `M` every time (up to rounding).

## Back to the triangle

Leaving out the fourth circle gives the same weighted average of the three corners, which is the [Gergonne point](wiki:Gergonne_point) `Ge = (k<sub>A</sub>A + k<sub>B</sub>B + k<sub>C</sub>C)/(k<sub>A</sub> + k<sub>B</sub> + k<sub>C</sub>)`. The page's last claim is that the inner Soddy centre `S`, `M` and `Ge` lie on one straight line. The test confirms it, and finds the same collinearity for the outer choice. `Reset diagram` and the colours are modern conveniences; the geometry and the two circle choices follow the applet.

:::tip
Try dragging one corner almost onto the line through the other two: the fourth circle shoots off the board, but the three lines still cross at one point. Then switch to Outer circle without moving anything.
:::
