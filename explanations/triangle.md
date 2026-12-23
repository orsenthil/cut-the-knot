---
game: See why adding 1 + 2 + 3 and so on up to a number is the same as half a rectangle of dots.
howToPlay: "Pick how many rows you want and a view. Watch the dots split into two equal triangles, or watch Gauss's row-by-row count."
---

Put `N` rows of `N + 1` dots in a rectangle. Cut it along a staircase and you get two pieces that look the same. The number of dots in one piece is a [triangular number](wiki:Triangular_number): `1 + 2 + … + N`.

## Two triangles make a rectangle

Row `j` (counting from 0) has `N − j` dots in the upper triangle and `j + 1` in the lower one, so the upper triangle has `N + (N − 1) + … + 1` dots and the lower has `1 + 2 + … + N`. Turning one triangle half a turn fits it exactly onto the other, so each holds half of the `N(N + 1)` dots:

> `1 + 2 + … + N = N(N + 1) / 2`

The Greek view shows this picture; the tester built it for every `N` from 1 to 10 and counted the dots.

## Gauss's way

The story goes that young [Gauss](wiki:Carl_Friedrich_Gauss) added up 1 to 100 by pairing the numbers from both ends: `1 + 100`, `2 + 99`, and so on, every pair making 101. In the Gauss view the bright row shows one such pair: `N − j` purple dots and `j + 1` green ones always make `N + 1`. There are `N` rows, and together they count the sum twice.

## Two in a row make a square

A triangle with `n` dots on its side and a smaller one with `n − 1` fit together into an `n` by `n` square of dots: `T(n − 1) + T(n) = n²`. This was checked for every `n` up to 2000.

A note on the source: the cut-the-knot page the catalogue listed for this applet is about five points in a triangle and does not use it. The applet itself only shows the dots, so this page follows the applet. One small thing is kept as it was: in the Greeks and No animation views the triangles are drawn one pixel apart from the first repaint on.

:::tip
Choose N = 1 in the Gauss view. Why does the bright row never move?
:::
