---
game: Pick a spot on a colourful map and watch a point hop around it, one jump at a time.
howToPlay: Click the picture (or move with the arrow keys and press Enter), then press Iterate. Press Clear to wipe the lines.
---

Every point of the picture is a complex number `c`. Square a number, add `c`, square the result, add `c` again, and so on: the colour says how quickly the numbers fly off to infinity, and the dark region is made of the values of `c` for which they never do. There is no cut-the-knot page for this applet, so what follows rests on standard facts and on the applet's own constants. A Node test checks each of them.

## The orbit

Choosing `c` starts the sequence at `z<sub>0</sub> = c` and then `z<sub>n+1</sub> = z<sub>n</sub><sup>2</sup> + c`. Iterate draws a segment from each point to the next, one step every tenth of a second. For `c = &minus;1` it bounces between `&minus;1` and `0` for ever; for `c = 1` it goes 1, 2, 5, 26, 677 and leaves the picture. Points in the dark region keep a bounded orbit, which may settle down, cycle or wander; points outside run away.

## When does a point count as escaped?

If `|z|` ever exceeds 2 while `|c| &le; 2`, the numbers can only grow, so the Mandelbrot set lies inside the disc `|c| &le; 2`. (Test: no pixel outside that disc is in the set.) The applet stops when `|z|<sup>2</sup> &gt; 4.1`, a little beyond 4, and gives up after 960 steps. The count of steps, modulo 20, picks one of 20 colours blended from dark blue to gold; points that need 959 or 960 steps are painted as part of the set itself. That is a guess, not a proof: a point can escape on step 5,000 and still look dark here.

## Easy parts of the set

The big heart is the main [cardioid](wiki:Cardioid), where the orbit settles to one point. The round bulb to its left, a disc of radius 1/4 around &minus;1, is where it settles into a cycle of length 2, like the orbit of &minus;1. The test confirms that no pixel inside either shape ever escapes. Because replacing `c` by its conjugate gives the conjugate orbit, the picture is mirror-symmetric about the real axis, so the applet computes only the upper half of the rows and copies each row `r` to row `256 &minus; r`. (Test: the copied rows are identical to ones computed directly.)

:::tip
Click just outside the dark region near a thin tendril and watch how long the point lingers before it flies away. Then click in the small bulb on the left and see the two-point cycle.
:::
