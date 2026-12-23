---
game: A line through one point of a circle cuts it again; slide the line and watch the second point make whole-number right triangles.
howToPlay: Drag a dot, or focus it and press the arrow keys. Tick &ldquo;Snap to grid&rdquo; to keep the numbers whole.
---

Slide the line through the circle and the printed fractions change. They are the coordinates of the second crossing point, and they always hide a right triangle with whole-number sides.

## Where the line meets the circle

The circle is the [unit circle](wiki:Unit_circle) `x² + y² = 1`. The line goes through `(-1, 0)` with slope `t`, so `y = t(x + 1)`. Put that into the circle:

> `x² + t²(x + 1)² = 1 &nbsp;&rarr;&nbsp; (x + 1)((1 + t²)x + (t² − 1)) = 0`

The first factor is the point `(-1, 0)` we started from; the second gives `x = (1 − t²)/(1 + t²)` and `y = 2t/(1 + t²)`. Write `t = b/a` with whole numbers and the point is `x = (a² − b²)/(a² + b²)`, `y = 2ab/(a² + b²)`. The applet prints exactly these numbers: `X = a² − b²`, `Y = 2ab`, `Z = a² + b²`, then `x = X / Z` and `y = Y / Z`. The logic test checked `X² + Y² = Z²` for every pair from −30 to 30.

## Every rational point

If `t` is a fraction then so are `x` and `y`; and going back, `t = y/(x + 1)`, so a rational point gives a fraction back. That is a one-to-one match between fractions and [rational points](wiki:Rational_point) of the circle (all but `(-1, 0)`), and multiplying `x` and `y` by `Z` gives a [Pythagorean triple](wiki:Pythagorean_triple). Every triple `x² + y² = z²` is a rational point `(x/z, y/z)`, so the circle holds them all.

## Primitive triples and parity

`Y = 2ab` is always even, and `Z − X = 2b²`, `Z + X = 2a²`. When `a` and `b` are coprime and of opposite parity, `X` and `Z` are odd and the triple has no common factor: it is primitive. If both are odd all three numbers are even, and a common factor `d` of `a` and `b` puts `d²` into the triple. Every primitive triple appears here: the test generated each one with hypotenuse up to 500 exactly four times (once for each sign of `X` and `Y`), the same list a brute-force search finds.

## The applet's picture

The shaded triangle joins the centre `O`, the foot `F = (X/Z, 0)` and the point `Q`, so its legs are `|x|` and `|y|` and its hypotenuse is the radius: that is `x² + y² = r²`, the same statement for a circle of any size. The line's equation is printed the applet's way: `2y -(x + 1) = 0` means `2y = x + 1`. With snapping off, the applet measures the slope in screen pixels and truncates them (the page's Remark explains why that is still a rational slope); this port keeps that. At `(-1, 0)` the applet printed `x =0 /0`; this port says there is no second point instead. The text box no longer needs dragging: it sits under the picture. The original applet needed a Java plugin that browsers no longer have, so the old page now shows a Wolfram demonstration instead; this port was made from the applet's bytecode.

:::tip
Tick &ldquo;Snap to grid&rdquo; and drag the dot around `(0, 1)` and `(1, 0)`: which triples come out? Then untick it and watch the numbers grow.
:::
