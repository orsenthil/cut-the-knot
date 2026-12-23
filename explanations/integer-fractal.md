---
game: Every dot in the grid gets its shade from its row and column numbers, added, multiplied or combined bit by bit.
howToPlay: Choose an operation and slide the number of rows and colours. Tick Binary to keep only two shades, or Triangle to see half the square.
---

The applet draws a dot for every pair of whole numbers and shades it by a number worked out from the pair. The same grid turns into bands, a chequerboard or a [Sierpinski gasket](wiki:Sierpinski_triangle) just by changing the operation. Every statement below was checked by the test for every operation, both shapes, both colour modes and every pair of coordinates up to 63.

## Two numbers, one shade

Count the columns as `x` and the rows as `y`, from the upper left corner. The dot at `(x, y)` gets the number `f(x, y)`, where `f` is the chosen [bitwise](wiki:Bitwise_operation) or arithmetic operation: `x OR y`, `x AND y`, `x XOR y`, `x MOD y`, `x*y OR x+y`, and the rest. In Modulus mode the shade is `f(x, y) MOD n` for `n` colours; in Binary mode zero stays the first shade and every other number becomes the last. Reverse Colours flips the shades.

The shades are grey: colour `i` is `round(255 i / (n - 1))`, so 0 is black and `n-1` is white, which vanishes into the applet's white background. The triangular shape draws only the lower left half, sheared to the middle; the square mirrors each dot across the diagonal. That mirroring is invisible for every operation except `x MOD y`, where the upper half shows `y MOD x` instead.

## Pascal's triangle in disguise

Choose `x AND y` and tick Binary. A dot is black exactly when `x AND y = 0`. Along the anti-diagonal `x + y = n` the pairs are `(k, n-k)`, and [Lucas's theorem](wiki:Lucas%27s_theorem) says `binom(n, k)` is odd exactly when `k AND (n-k) = 0` - when adding `k` and `n-k` in base 2 carries nothing. So each anti-diagonal of the picture is a row of [Pascal's triangle](wiki:Pascal%27s_triangle) modulo 2, and the black dots are the Sierpinski gasket. The test compared all 4096 pairs with exact binomial coefficients, and checked the gasket's three-copy self-similarity: at size `2n` the picture is three copies of the size-`n` picture.

The cut-the-knot page credits Simone Severini with noticing that the gasket also comes out of `x AND y` in Binary mode. That is exactly right, read along the anti-diagonals as above; in the square array each anti-diagonal is complete, while the triangle shows its left half.

## What the modulus does

With 32 rows and 31 colours, `x OR y` is at most 31, so taking the remainder modulo 31 changes exactly one value: 31 becomes 0. The picture is the OR table with a single shade relabelled. That table is self-similar: in the table of size `2n` each quarter is the size-`n` table, and the three quarters off the top-left corner are it plus `n`.

The page says this picture resembles Pascal's triangle in [modular arithmetic](wiki:Modular_arithmetic). It is a resemblance, not an identity: along `x + y = n` we have `x OR y = n - (x AND y)`, not the parity of a binomial coefficient. The exact Pascal picture is the AND one above.

## The remainder tables

For `x MOD y` row 0 is all zero - the applet writes 0 instead of dividing by zero - and row `y` counts `0, 1, ..., y-1` round and round, so the triangle is a fan of sawtooths. `x+y MOD x*y` divides by `x*y`, except that the applet divides by 1 when `x*y = 0`; `x*y MOD x+y` uses 0 when `x+y = 0`. The test checked each of those corner cases.

:::tip
Try `x AND y` with Binary ticked and 64 rows: the black dots are exactly Pascal's triangle mod 2. Then set 64 rows, 64 colours, `x*y AND x+y` and Reverse colours - the picture the page calls a koala bear.
:::
