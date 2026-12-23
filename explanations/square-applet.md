---
game: "This is a picture to explore, not a game to win: a square of dots is split into two staircases."
howToPlay: Press the picture, or the Next picture button, to change the size of the square. The two colours swap each time.
---

An N by N square of dots is cut along its anti-diagonal into two staircases. This is not one of the square-dissection puzzles elsewhere on the site: nothing is cut up or turned, the same square is simply counted two ways.

## Two staircases, one square

Count the upper staircase row by row: N + (N-1) + ... + 1 = `T(N) = N(N+1)/2`. The lower staircase has (N-1) + ... + 1 = `T(N-1)`. Together they are every dot of the square, so `T(N-1) + T(N) = N²`. That is a [proof without words](wiki:Proof_without_words) of the page's identity `N(N+1)/2 + (N-1)N/2 = N²`. The applet counts the anti-diagonal in the upper staircase, which is what makes the two counts T(N) and T(N-1) rather than something else.

## Why the difference is N

The n-th [triangular number](wiki:Triangular_number) adds a row of n dots to the one before: `T(n) - T(n-1) = n`. So the two staircases differ by exactly the side of the square, and the page's "more profound" rewriting, `T(n-1) + T(n) = (T(n) - T(n-1))²`, is the same identity seen from another side. A sum of two consecutive triangular numbers is a [square number](wiki:Square_number), which is exactly what the picture shows.

## The applet's picture

The applet is an N by N grid of circles, N from 3 to 9, starting at 6; a click moves to the next N and swaps which staircase gets the special colour. Its own name string says "Triangular numbers" even though the class is Square. The logic test confirms the page's formulas for N = 1 to 1000 and the picture's counts for every N the applet can show. The other Square puzzles on this site are different: Square in a Circle in a Square nests shapes, Square Sieve colours numbers by their divisors, Square out of a Quadrilateral builds squares on a four-sided shape, and Square, Similarity and Slopes slides a point along a square's side.

:::tip
Press until N = 9: the upper staircase has 45 dots and the lower has 36, and 45 + 36 = 81.
:::
