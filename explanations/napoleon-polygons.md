---
game: A shape with straight sides is changed again and again by putting a new corner on each side, and the new shapes get closer and closer to a perfectly regular one. Make a messy shape and see.
howToPlay: Drag the dark corners of the first shape, or move a focused corner with the arrow keys. Change the number of corners and which step is left out, and tick Show triangles to see how the new corners are made.
---

[Napoleon's theorem](wiki:Napoleon%27s_theorem) says that if you build equilateral triangles on the sides of any triangle, the three centres form an equilateral triangle. It holds for outer and inner triangles alike (the test checked 5,000 random triangles both ways). Here is a far bigger statement, found by Petr, Douglas and Neumann.

## One step

Treat corners as complex numbers. For a number c, put a new corner on each side from `A` to `B` at `C = (1 − c)A + cB`: the triangle `A, B, C` is similar to the triangle `0, 1, c`. With `c = 1/2 + i√3/6` this is the centre of an equilateral triangle on the side. The new polygon has the same centre of gravity as the old one (the test checked it for every polygon in every chain).

## Many steps

Let `w = e<sup>2πi/N</sup>`. Step k uses `c = 1/(1 − w<sup>k</sup>)`. Write the corners as a sum of "spinning" patterns (a [discrete Fourier transform](wiki:Discrete_Fourier_transform)): step k removes exactly the pattern that spins N − k times round, and leaves the average position alone. So do every step k from 1 to N − 1 *except one* (the number you leave out): all patterns die except one, and what is left is a regular N-gon, a star if the leftover pattern spins more than once. For N = 3 this is Napoleon's theorem, for any triangle. The test applied the steps to 23,400 random polygons with N from 3 to 15 and every number to leave out: the last polygon was always exactly regular (to 3 × 10<sup>−12</sup>), the order of the steps never mattered, and with nothing left out (0) the whole thing collapses to the centre of gravity.

## What you see

The dark polygon is the one you drag. The coloured ones are made one after another, the last drawn thickest. For N = 5, leaving out 1 gives a pentagon, and leaving out 2 gives a pentagram. The triangles you can switch on are the similar triangles on the sides at each step. (The page uses the same step numbers as the original applet; the leftover pattern is the one that spins N − m times, which turns the same way round but backwards.)

:::tip
Drag the corners of the pentagon as wildly as you like. Does the thick polygon ever stop being a regular pentagon? Now try leaving out 2.
:::
