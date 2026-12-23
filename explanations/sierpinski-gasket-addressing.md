---
game: Press A, B or C to shrink a triangle toward a corner, again and again, and watch two different routes end on the very same tiny triangle.
howToPlay: Tap a letter to add one, or Back and Reset to change your mind. Switch between Address and Transform to see the two routes, and drag the corner dots to reshape the triangle.
---

Three maps, each pulling the whole triangle halfway toward one corner, are an [iterated function system](wiki:Iterated_function_system) whose [attractor](wiki:Attractor) is the [Sierpinski gasket](wiki:Sierpinski_triangle). Pressing a letter applies one map. Strange but true: reading a string of letters one way or the reverse, you land on the same little triangle.

## Three half-size copies

Each map is a [contraction](wiki:Contraction_mapping) with ratio `1/2` and a [fixed point](wiki:Fixed_point_(mathematics)) at its corner: `F_i(P) = (P + V_i)/2`. Applying all three to the big triangle `T_0` gives the three corner triangles of the first trema step, `T_i = F_i(T_0)`. The logic test checks that each map fixes its own corner and halves every side.

## Read the address backwards

A string `s_1 s_2 ... s_n` names one small triangle. The Transform view applies the maps in reverse order:

> `T_{s_1...s_n} = F_{s_1}(F_{s_2}(...(F_{s_n}(T_0))...))`

The Address view instead nests corner triangles forwards. The sequences of triangles in between are different (the transform view starts from the *last* letter, the address view from the first), yet the final triangle is identical. The logic test confirms this for all 1,093 addresses of up to six letters.

## Two claims that need a small fix

The page says that *regardless of the starting point* `x_0`, the `n`th iterate lands in the addressed triangle. That needs one condition: `x_0` must begin inside the big triangle `T_0`. From a point outside `T_0` a single step can leave it outside the target corner. (The logic test checks a point beyond corner B against the A corner.)

The page also says that whenever a block of letters appears, one of the iterations falls into that block's triangle. This is right if you take the iterate just before the block as a fresh starting point &mdash; the chaos game's own argument. Read literally about the original orbit it can fail: starting from corner C and playing `A, B, B, B, ...`, the points never get more than halfway toward B, so none enters the B corner triangle; their limit is the midpoint of A and B.

## Random letters and nine maps

In a random infinite string of `A, B, C`, each letter, and any block of letters, turns up with [probability](wiki:Probability) 1: after `n` draws the chance of never seeing one particular letter is `(2/3)^n`, which tends to 0. The footnote's nine maps `F_i F_j`, each of ratio `1/4`, have the same attractor; the logic test confirms their 81 four-step images are exactly the 81 addressed triangles at depth four.

:::tip
Press A, B, C, then switch between Address and Transform. Watch the first small triangle jump to a different corner while the last one stays put.
:::
