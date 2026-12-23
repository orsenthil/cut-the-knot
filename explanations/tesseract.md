---
game: Build a four-dimensional cube step by step and turn it. Then take a little pair of arrows on a trip over its squares so that it comes home flipped over.
howToPlay: Press Start and keep pressing Continue. In the puzzle below, press the square buttons to move the coloured arrows. You win when they come back reversed.
---

A [tesseract](wiki:Tesseract) is the four-dimensional [hypercube](wiki:Hypercube): all points `(x, y, z, h)` with every coordinate between 0 and 1. The picture is its shadow on the screen.

## Counting its parts

Each step of the construction moves the last shape along a new direction. Every old part is then present twice, and every old part also sweeps out a new part one dimension higher. That doubling-plus-sweeping is exactly multiplication by `2x + 1`, so the n-dimensional cube's parts are the coefficients of `(2x + 1)<sup>n</sup>`:

> `(2x + 1)<sup>4</sup> = 16x<sup>4</sup> + 32x<sup>3</sup> + 24x<sup>2</sup> + 8x + 1`

Read from `x<sup>4</sup>` down: 16 vertices, 32 edges, 24 squares, 8 cubes and 1 tesseract.

## Turning in four dimensions

In 4D you turn about a plane, not a line, and there are six planes of rotation, one for each pair of axes. The cube drawn in colour can be turned through the fourth dimension until it shows its other side. A hyperplane `Ax + By + Cz + Dh = E` cuts the tesseract in a solid: a cube for `h = 1/2`, an octahedron for `x + y + z + h = 2`. The logic test checked both, and that every one of the six turns really is a rotation.

## Coming home reversed

In a tesseract three squares meet at every edge. Glide the reper (without turning it) across the edge into the next square, then the next, and back into the first: it returns as a mirror image. Those three squares form a one-sided strip, like a [M&ouml;bius strip](wiki:M%C3%B6bius_strip). The logic test searched every route: three moves is the fewest from every square, the only three-move solutions go round one of the square's four edges, and no trip inside a single boundary cube can ever reverse the reper, because a cube's surface is two-sided.

:::tip
Note the square's name, pick one of its edges, and visit the other two squares that share it.
:::
