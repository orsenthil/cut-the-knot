---
game: Each dot is the two dots above it added together, and numbers wrap around when they get too big. The same shapes keep coming back.
howToPlay: Click or tap a dot in the top row to change it. The sliders and buttons change the number, the shape and how the dots are drawn.
---

The board is a lattice of dots, and each dot is the two dots above it added together with wrap-around: after the number you picked, counting starts again from 0. Starting from one dot this is Pascal's triangle with every entry replaced by its remainder, and for the number 2 the picture is the Sierpinski gasket.

## A lattice of sums

Every dot is the sum of the two dots above it, and only the remainder is kept: `p = (q<sub>1</sub> + q<sub>2</sub>) mod N`, where N is the *modulo* on the slider. In the triangle shape, dot j of row i is the [binomial coefficient](wiki:Binomial_coefficient) `C(i, j)` taken mod N: the number of walks from the apex down to that dot, each step going left or right.

In the rectangle shape the same rule runs on a [hexagonal lattice](wiki:Hexagonal_lattice): rows alternate between a full row and a row one dot shorter, half a step apart, so each dot really does sit between the two above it. The top row is a slice of an endless triangle, and dots beyond the picture count as 0 - which is why the end dot of every other row has only one parent showing.

## Remainders make the colours

Two numbers get the same colour when their difference is a multiple of N: that is [modular arithmetic](wiki:Modular_arithmetic). With N = 2 there are only two remainders, 0 and 1, so even dots vanish and odd dots stay - the pattern is the [Sierpinski gasket](wiki:Sierpinski_triangle). Bigger N gives more colours, one per remainder.

For a prime N, which dots survive is decided by [Lucas's theorem](wiki:Lucas%27s_theorem): write i and j in base N; `C(i, j)` is not divisible by N exactly when every digit of j is at most the matching digit of i. For N = 2 that means the 1-bits of j are a subset of the 1-bits of i, so row i has `2<sup>(number of 1-bits of i)</sup>` surviving dots. The test checks that for every row up to 49, and checks the whole triangle against exact binomial coefficients for every N from 2 to 10.

## Why the picture repeats

Modulo 2 a dot plus itself is 0, so two equal copies of the gasket cancel. Row 2<sup>k</sup> is 0 everywhere except at its two ends (`C(2<sup>k</sup>, j)` is even for every j in between), so each end starts a fresh copy of the gasket and the copies add mod 2 - which is why the picture repeats at every power of 2. For a prime N the same argument leaves just two surviving dots in row N<sup>k</sup>. The test checks the companion article's claims too: row 2<sup>k</sup> has two nonzero dots with 2<sup>k</sup> - 1 zeros between them, row 2<sup>k</sup> - 1 is solid, and row 2<sup>k</sup> - 2 alternates.

Another consequence: complementing the top row modulo 2 (1 for 0 and 0 for 1) leaves every row below it unchanged, because `(1 - a) + (1 - b)` is `a + b` modulo 2. The test checked that as well.

## What this applet does, and what was checked

The applet shows rows of dots (or digits), each one the two above added modulo N. Click a dot in the top row to cycle it through 0, 1, ..., N-1; Undo takes the last click back. The top row can be a single 1, a random row or all 1s, and the triangle always starts from a single apex. Modulo runs from 2 to 10 and rows from 5 to 50.

The logic test checks the page's claims exhaustively: every drawn dot is the sum of its two parents mod N (with dots off the edge counted as 0), every top dot cycles through all N remainders and returns to where it started, the three first rows are what the page says, "Multiples" really gives a two-colour picture, and the triangle's apex is clickable. It also compares the port with a second transcription of the applet's bytecode over every modulo, row count, shape and first row.

A few applet quirks are kept: "Skip zeros" only hides dots in the rectangle shape, a digit keeps its remainder's colour even when "Multiples" is on, and row numbers only appear below 21 rows. One thing is changed: the original's row spinner drew one more row than it showed, so its "50" meant 51 rows; here the slider means exactly the number of rows, and 50 is the maximum the page mentions.

:::tip
Set the modulo to 2 with a single 1 in the top row, then try 3, 4 and 5. Count the dots that survive in each row and compare with the remainders of Pascal's triangle.
:::
