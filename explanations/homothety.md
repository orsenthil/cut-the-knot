---
game: A blue point is the center of a drawing machine that makes bigger, smaller or flipped copies of a shape.
howToPlay: Press Add polygon, then drag the orange, red and blue points on a slider to choose the stretch. Use the number boxes for more copies or more sides.
---

One point and one number can turn any shape into a whole family of copies. Move the blue slider point past the red one and the copies flip to the other side of the center; put it between orange and red and they shrink.

## A center and one number

A [homothety](wiki:Homothety) with center `O` and coefficient `k` sends each point `P` to `P' = O + k(P - O)`. The points `O`, `P` and `P'` stay on one line, and the *signed* lengths obey `OP' / OP = k`. That is why a negative `k` puts the copy on the far side of the center. On each slider the orange point reads 0, the red point reads 1 and the blue point reads `k = (V - O) / (U - O)`; the logic test checked this formula, and the way dragging 0 or 1 instead moves V but keeps `k`, against the applet's slider code on 252 settings. When the orange and red points are at most one pixel apart the applet refuses to read the slider, and this page does too. The page calls the zero point yellow; the applet's own drawing code uses orange, so this page keeps the orange dot.

## What stays the same

Every copy is an [affine transformation](wiki:Affine_transformation) that multiplies every direction by the same number. Parallel lines therefore land on parallel lines, angles keep their size, and the order of the corners (the orientation) never flips while `k` is not zero. Areas grow by `k&sup2;`, which the test confirmed on a grid of coefficients. Switch on “Show lines” to see that each vertex travels along the straight line through its center; the page's claim that all these things are preserved held in every case tested.

## Going backwards, and staying put

Undo a stretch by stretching by `1/k` from the same center: `H(O, 1/k)` followed by `H(O, k)` returns every point exactly where it began. The test checked both orders for positive and negative `k`. For `k` different from 1, only the center stays fixed: solving `O + k(P - O) = P` forces `P = O`. When `k = 1` nothing moves at all. The page excludes `k = 0` as trivial; at that value every point collapses onto the center and there is no inverse, so the inverse claim is checked only where the page says it applies. This is the idea behind a [fixed point](wiki:Fixed_point_(mathematics)).

## Two stretches in a row

Apply `k1` and then `k2` and the combined coefficient is `k1 k2`. If that product is not 1, the result is another homothety and its center lies on the line through the two old centers. If the product is 1, the `P` term disappears and the result is a [translation](wiki:Translation_(geometry)) parallel to the line joining the centers. Switch on “Show product” to watch matching corners join up. Two homotheties with the same center commute; with different centers they usually do not — the test found an example and checked all 81 pairs for the formulas. One presentation difference from the applet: it scatters its centers at random on each load and stacks slider rows 20 pixels apart, while this page uses a fixed seed and spaces the rows so twenty of them fit on a phone. Both start with no shapes until Add polygon is pressed.

:::tip
Set one homothety to `k = -1` for a half-turn about its center, then make a second with `k = 2` and turn on “Show product”: the two shapes differ by a single stretch of `-2`.
:::
