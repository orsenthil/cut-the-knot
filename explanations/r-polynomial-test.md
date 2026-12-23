---
game: "A picture to play with: the wavy line is cos x and the other curves are polynomials that try to follow it, with nothing to win."
howToPlay: Change N to draw more polynomials, and change the numbers under the picture to change the window. Click the right half of a number to make it bigger, the left half to make it smaller; the arrow keys work too.
---

The wavy line is `cos x`. The other curves are its Taylor polynomials at 0: `T0 = 1`, `T1 = 1 &minus; x&sup2;/2`, `T2 = 1 &minus; x&sup2;/2 + x&#8308;/24`, one more term each time. N says how many are drawn. Adding terms makes the approximation better near 0 and, surprisingly, worse far from it.

## The series

`cos x = 1 &minus; x&sup2;/2! + x&#8308;/4! &minus; x&#8310;/6! + &hellip; = &sum; (&minus;1)<sup>k</sup> x<sup>2k</sup>/(2k)!`. Each `Tk` is a partial sum, of degree `2k`, and all its odd coefficients are 0: like cos, it is even, `Tk(&minus;x) = Tk(x)`. The applet keeps N between 1 and 11, so the highest curve is `T10`, of degree 20. This is a [Taylor series](wiki:Taylor_series), taken at 0.

## Near zero, more is better

The error of a partial sum is bounded by the next term: `|cos x &minus; Tk(x)| &le; |x|<sup>2k+2</sup>/(2k+2)!`. On &minus;2..2 the error of `T10` is under `10&#8315;&#185;&#8308;` (the test measures it): the next term `|x|&sup2;&sup2;/22!` is at most `3.8&times;10&#8315;&#185;&#8309;`, and the rest is the rounding of the arithmetic. So there more terms can only help: the [factorial](wiki:Factorial) in the denominator grows faster than any power of x.

## Far from zero, more is worse

For a fixed x, the term `x<sup>2k</sup>/(2k)!` grows before it shrinks, so the partial sums swing wildly: at `x = 6`, `T1 = 1 &minus; 18 = &minus;17` while `cos 6 &asymp; 0.96`, and `T2 = 37`. The cut-the-knot page says that for x large in absolute value the best approximation is the constant term `y = 1`. That is true in the limit, but the test finds "large" starts only around `|x| &asymp; 9.4` for the drawn degrees: at `x = 6`, `T10` is much closer to cos than 1 is, and at `x = 5` even `T5` beats it. The series still converges for every x (cos is an [entire function](wiki:Entire_function)), but out there you need far more terms.

## How the picture is drawn

The applet samples every 4 pixels: each pixel x is turned into a math x, the polynomial is evaluated there by [Horner's method](wiki:Horner%27s_method), and the value is turned back into a pixel y. A segment is dropped when either end is more than 30000 pixels from the axis, so a steep curve breaks into pieces. The numbers under the picture are the window bounds: click the right half of a number to raise it, the left half to lower it, or drag. This is the sibling of [the other polynomial graph](../polynomial-test/) on this site: there you edit every coefficient of one polynomial; here the family is fixed and a single number N picks how many partial sums of cos are drawn. The cut-the-knot page no longer runs the Java applet (browsers dropped Java plugins) and points to a Wolfram Demonstration instead.

:::tip
Set N to 11 and widen the window to x = &minus;15..15: watch where the high-degree curves leave the wave. Can you find a window where `T10` is the best curve at one edge and the worst at the other?
:::
