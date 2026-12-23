---
game: "This is a drawing, not a game: three circles sit in the corners of a triangle inside a bigger circle."
howToPlay: Drag the points A, B and C, or focus one and use the arrow keys. Tick Check computations to compare the big circle with an old rule, or Show names to label the points.
---

In 1795 a Japanese temple tablet asked a surprising question: if you know the three corner circles, can you work out the circle around them? The rule really does work — but one line of the printed formula has a small slip.

## Three circles in the corners

Each circle is [tangent](wiki:Tangent) to two sides of the triangle and to the [circumcircle](wiki:Circumcircle); these are the [mixtilinear](wiki:Incircle) circles. The applet finds them with straight lines: through the incenter I it draws a line across the angle bisector at A, cuts the two sides, and erects perpendiculars there. Their meeting point is the circle's centre. Checking all three circles at more than a thousand triangles confirms that each touches its two sides and the big circle. If the triangle's inradius is `r`, the circle in angle A has radius `r / cos²(A/2)` — verified for every triangle in the test.

## The rule from 1795

Let `x`, `y`, `z` be the diameters of the circles in angles A, B, C. The sangaku says the circumscribed circle has diameter

> `xyz [ xy / (x²y² − (x−y)²z²) + 0.5 / ((x + y)z − xy) ]`

The applet draws two bare numbers: the measured one is 0.2 times the circumradius and the computed one uses 0.2 times each corner radius. Every number is one tenth of a true diameter, so the comparison is fair. Tick Check computations to see them. The logic test applies the rule to over a thousand triangles and finds the same answer as the drawing every time; that is the page's claim, and it holds.

## Why the two fractions fit

Put `α = tan(A/2)`, `β = tan(B/2)`, `γ = tan(C/2)`, so `αβ + βγ + γα = 1`. With `k = r/5` the three diameters are `k(1+α²)`, `k(1+β²)`, `k(1+γ²)`. Writing those in the rule, its two denominators become `4kαβ·xyz` and `2k²γ·√((1+α²)(1+β²)(1+γ²))`. The whole expression collapses to

> `k · √((1+α²)(1+β²)(1+γ²)) / (4αβγ)`

Since `cos(A/2)cos(B/2)cos(C/2) = s/(4R)` and `αβγ = r/s` for a triangle with semiperimeter `s` and circumradius `R`, this is `(r/5)(R/r) = R/5` — exactly the measured number. Both denominators are positive, so the rule never divides by zero for a real triangle.

## A slip in the printed formula

The sentence before the formula says to subtract `[(x−y)z]²` from `(xy)²`, and so does the applet's comparison code. But the displayed formula ends its first denominator with `(x−y)²x²`. That last `x` should be a `z`. On the opening triangle the printed version gives about 27.14 where the true answer is 26.89 in the applet's units. It happens to agree when `x = y` or `x = z`, which is why an equilateral diagram hides the slip. This is the [sangaku](wiki:Sangaku) text, not a different puzzle: the old prose, the applet and this port agree on the correct rule. The applet also computes a random starting angle it never uses, and starts with names hidden unless its page asks for them; neither changes the drawing.

:::tip
Try Even triangle: all three diameters become equal, so even the misprinted formula gives the right answer.
:::
