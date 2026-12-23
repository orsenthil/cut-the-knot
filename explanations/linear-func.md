---
game: Move a line on the grid and read its equation in eight different forms.
howToPlay: Drag the line or one of its two dots. Pick a form below, and tick Reduce to divide the numbers down.
---

One line, written eight ways. Drag the line or its dots and the numbers change, but every form is meant to describe exactly the same set of points.

## One line, eight equations

Name the two defining points `(x<sub>1</sub>, y<sub>1</sub>)` and `(x<sub>2</sub>, y<sub>2</sub>)`, and put `dx = x<sub>1</sub> &minus; x<sub>2</sub>`, `dy = y<sub>1</sub> &minus; y<sub>2</sub>`. With `p` the first point and `q` the second, the menu prints:

> `dx&middot;(y &minus; q.y) = dy&middot;(x &minus; q.x)` &mdash; two points
> `A x + B y + C = 0` with `A = dy`, `B = dx`, `C = &minus;q.x&middot;dy + q.y&middot;dx` &mdash; general
> `(A x + B y + C) / &radic;(A&sup2; + B&sup2;) = 0` &mdash; normalized
> `x/a + y/b = 1` &mdash; intercepts
> `y &minus; q.y = m(x &minus; q.x)` &mdash; point-slope
> `y = m x + c` &mdash; slope-intercept
> `(x, y) = p + t&middot;(dx, dy)` &mdash; parametric
> `dx&middot;(y &minus; q.y) &plusmn; dy&middot;(x &minus; q.x) = 0` &mdash; implicit

Each one says "this point lies on the line", so plugging either defining point in must make it true. The logic test parses every printed equation back into an expression and checks both points satisfy it, for every form and a few hundred random lines. The one form that can miss is the intercept form of a line through the origin, which the applet gets wrong (see below).

## The normal vector, and what "normalized" means

In `Ax + By + C = 0` the pair `(A, B)` is a [normal vector](wiki:Normal_(geometry)): it is perpendicular to the line, because two points on the line have the same value of `A x + B y`, and their difference is a direction along the line. Dividing the whole equation by `&radic;(A&sup2; + B&sup2;)` makes that vector a unit vector. The page says the applet rounds the normalized coefficients to up to six digits; it does not. The code asks for `CutDigits(..., 2)`, so each coefficient keeps two decimals (and no leading zero: `.45`, not `0.45`), and `A&sup2; + B&sup2;` is only about 1. The test measures the error and pins it to the applet's real bound.

## What "Reduce" really does

The general form multiplies out to whole numbers, so the same line has infinitely many coefficient triples: any common factor can be divided out. With Reduce on, the applet divides by `gcd(A, B, C)`, and the fractions in the intercept and slope forms are cancelled the same way, with the [greatest common divisor](wiki:Greatest_common_divisor) of numerator and denominator. That is what makes the reduced general form have no common factor left. The page calls the result "the simplest form"; it is simpler, but not always simplest. For a vertical line it still prints `x/1 = 1` rather than `x = 1`, and a negative coefficient after the equals sign comes out as `= - 4`, with a double space. The test records those exact outputs rather than pretending otherwise.

## Where the page and the applet disagree

The page says that when `x<sub>1</sub> = x<sub>2</sub>` the two-point equation "is simplified to `x = x<sub>1</sub>`". The applet only does that for point-slope, slope-intercept and implicit; the two-point form itself still prints `0(y &minus; y<sub>2</sub>) = dx(x &minus; x<sub>2</sub>)`, which reduces to `0 = x &minus; x<sub>1</sub>`.

The page also says the intercept form `xb + ya = ab` is more general because it "allows either a or b to be 0". For a line through the origin both intercepts are infinite, and the applet's intercept form then prints the wrong sign for the y coefficient: the line through `(0, 0)` and `(-4, -5)` comes out as `5x + 4y = 0`, and `5&middot;(-4) + 4&middot;(-5) = -40`, not 0. This port keeps the applet's output (it is a faithful port) and the logic test records the slip instead of hiding it; every other printed form really is its line.

Finally, when the two points are the same point, the applet divides by zero for several forms (it throws, so its label simply stops updating); the port shows a message instead.

:::tip
Try a steep line and switch to Intercepts, then to Parametric: the intercepts blow up as the line passes through the origin, while the parametric form just changes its direction vector.
:::
