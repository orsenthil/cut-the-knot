---
game: A square is cut into four pieces that seem to fill a rectangle with a different number of little cells; there is nothing to win or lose, but what is wrong?
howToPlay: Drag the four pieces from the square into the rectangle until each clicks into place. You can also press Tab to reach a piece&rsquo;s white dot and move it with the arrow keys (Shift for bigger steps).
---

An `8 &times; 8` square has 64 cells. Its four pieces seem to make a `5 &times; 13` rectangle, which has 65. This kind of trick [dissection](wiki:Dissection_problem) was named a *bamboozlement* by Greg Frederickson. Moving pieces cannot change how much paper there is, so something in the picture is not what it seems.

## The slanted edges do not line up

The diagonal of the rectangle looks like one straight line, built from the long side of a triangle and the slanted side of a four-sided piece. But the triangle&rsquo;s side goes `3` across for `8` up, and the other goes `2` across for `5` up. `3/8 = 0.375` and `2/5 = 0.4` are close, not equal. So there are two bent paths from one corner of the rectangle to the other, and between them lies a very thin [parallelogram](wiki:Parallelogram) that no piece covers. Its two middle corners are only about `0.07` of a cell from the true diagonal.

That parallelogram has no grid point inside it and none on its sides except its four corners, so [Pick&rsquo;s theorem](wiki:Pick%27s_theorem) gives its area at once: `0 + 4/2 &minus; 1 = 1`. It is exactly the missing cell.

## Fibonacci numbers

The lengths `3, 5, 8, 13` are neighbouring [Fibonacci numbers](wiki:Fibonacci_sequence) (`1, 1, 2, 3, 5, 8, 13, 21, &hellip;`, each the sum of the two before). For a square of side `F<sub>N+1</sub>` the rectangle is `F<sub>N</sub> &times; F<sub>N+2</sub>`, and [Cassini&rsquo;s identity](wiki:Cassini_and_Catalan_identities) says

> `F<sub>N+1</sub>&sup2; &minus; F<sub>N</sub> F<sub>N+2</sub> = (&minus;1)<sup>N</sup>`

So the two areas always differ by exactly one cell. When `N` is odd the rectangle is bigger and there is a gap, as with 64 and 65. When `N` is even the rectangle is smaller and the pieces *overlap* in the same thin shape: a `5 &times; 5` square, 25 cells, into `3 &times; 8`, only 24.

## Why big squares fool the eye

The error stays at one cell while the square grows, so it becomes a smaller and smaller part of the whole: 1 in 9 for the `3 &times; 3` square, 1 in 7921 for `89 &times; 89`. The two slopes also get closer, because the ratios of neighbouring Fibonacci numbers settle down, and the sliver gets thinner than the lines that draw it. The page of the original says this is easy to see for small `N` and nearly invisible for large `N`; the test of this page measured the sliver for every `N` from 2 to 10 and agrees.

As in the original, the triangles turn a quarter turn as you carry them over, and the eyes open wide when all four pieces are in. One change: a piece clicks into place from 10 screen units away instead of 4, so that a finger or the arrow keys can manage it. The same trick, with the gap hidden on purpose, is [A Faulty Dissection](../fibonacci-cheat/).

:::tip
Fill the rectangle with `N = 3`, then `N = 4`. In which one can you see a hole, and in which do two pieces fight for the same spot?
:::
