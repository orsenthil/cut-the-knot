---
game: Watch one tall isosceles triangle get cut into smaller isosceles triangles, step by step up to the top.
howToPlay: Drag A, B or C with a mouse or finger, or focus a corner and use the arrow keys. Use the N buttons to change the top angle, then press Check the pattern.
---

A tall isosceles triangle can be cut into a chain of smaller isosceles triangles, one after another, all the way to the top. With a 20° angle at the point, their base angles are 80°, 60°, 40°, 20° &mdash; a perfectly even staircase. Which triangles have such a decomposition, and why is the staircase always even?

## Every step is the same length

The applet starts at the base corner C, draws a circle centred there with radius `|BC|`, and meets the line through B and the top corner A. The next point is that meeting point, so the new segment is exactly as long as the base. It then repeats from the new point. The short cross strokes on the picture mark all the equal steps. Each slice has two equal sides, so each one is an [isosceles triangle](wiki:Isosceles_triangle). The logic test checks every step on all 177 settings of the applet's angle control.

## The angles go down by the top angle

Let two neighbouring slices have base angles `&alpha;` and `&beta;`, with `&alpha; &gt; &beta;`. The next slice down has base angle `180&deg; &minus; (180&deg; &minus; 2&alpha; &minus; &beta;) = 2&alpha; &minus; &beta;`, which is another `&alpha; &minus; &beta;` past `&beta;`. That difference never changes, and it equals `&gamma;`, the angle at the top corner. Starting from `(180&deg; &minus; &gamma;)/2`, the base angles form an [arithmetic progression](wiki:Arithmetic_progression):

> `base angle k = (180&deg; &minus; &gamma;)/2 &minus; (k &minus; 1)&gamma;`

For `&gamma; = 20&deg;` this gives 80°, 60°, 40°, 20°, exactly the four slices the applet draws.

## Only certain top angles close the chain

For the last slice to finish at the top corner, its base angle must be `&gamma;`. So `(180&deg; &minus; &gamma;)/2 = n&gamma;`, and the article's formula follows:

> `&gamma; = 180&deg; / (2n + 1)`

That is half the angle between two neighbouring corners of a regular [(2n + 1)-gon](wiki:Regular_polygon). For `n = 1` we get 60° and one equilateral triangle; `n = 2` gives 36° and the golden triangle 72-72-36; `n = 4` gives 20° and the four slices above. The next one, `&pi;/7`, is not a [constructible polygon](wiki:Constructible_polygon) angle. The logic test confirms each of these formulas over the whole slider range.

The applet also allows even values of N. Then `180&deg;/N` is not `180&deg;/(2n + 1)` for a whole number of slices, so the chain stops just below the top corner. The base angles still step by `&gamma;`, but the decomposition is not complete, and the article's closing formula does not apply. This page says so instead of pretending the picture closes.

:::tip
Try N = 9, then N = 5 and N = 3: count the equal steps. Then press + N many times to make a very thin triangle and watch the staircase shrink.
:::
