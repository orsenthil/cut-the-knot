---
game: Four dots sit on a circle and lines just touch it at each dot; there is nothing to win or lose.
howToPlay: Drag the dots around the circle, or focus one and use the arrow keys. Watch what happens when the two meeting points land on the crossing lines.
---

Start with four points on one circle: a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). Draw the line that just touches the circle at each point; opposite pairs of these lines meet at two new points, called S and T. Something surprising happens: one of those points lies on a diagonal exactly when the other lies on the other diagonal.

## A line made from a point

For a circle with center `O` and radius `R`, the two tangents at `A` and `C` meet at `S`. Every point `X` on the line `AC` then satisfies `(X − O)·(S − O) = R²`. That line is called the [polar](wiki:Pole_and_polar) of `S`, and `S` is its pole. The same holds for `B`, `D` and `T`: the diagonal `BD` is the polar of `T`. The logic test checked both equations for every one of thousands of quadrilaterals.

## Why the two crossings agree

[La Hire's theorem](wiki:La_Hire%27s_theorem) says that if one point lies on the polar of another, then the second lies on the polar of the first. Put `X = T`: T lies on the polar of S (the diagonal AC) exactly when S lies on the polar of T (the diagonal BD). The test verified this on a systematic angle grid and on thousands of random circles, and it found no counterexample: the page's "if and only if" claim is true for non-degenerate quadrilaterals.

## The same fact as symmedians

A [symmedian](wiki:Symmedian) of a triangle is the mirror image of a median in the angle bisector. In triangle `BDC` the symmedian from `C` passes through `T`, and in triangle `ABD` the symmedian from `A` passes through `T` as well. They are one line precisely when `T` is on `AC`. Through `S` pass the symmedian from `B` in triangle `ABC` and the symmedian from `D` in triangle `ADC`; these are one line precisely when `S` is on `BD`. La Hire links the two pairs, so the pairs coincide together.

## What opens the eyes

The applet has no winning move. Its three eyes open in one special position: with `P = AC ∩ BD`, it checks `dist(T, AC) / dist(P, S) &lt; 0.01` and `dist(S, BD) / dist(P, T) &lt; 0.01`. These are near-tests, not exact equality, so the eyes open for a small neighbourhood of the special position. If the tangents are parallel (opposite points), a meeting point does not exist and the eyes stay shut; the theorem still holds in the extended plane but the applet cannot show it. The test also found the case where the line `BS` is a diameter: then `D` is the antipode of `B`, the tangents at `B` and `D` are parallel, and the eyes stay shut even though the polar relation is true.

:::tip
Draw `S`, then drag `D` to the second place where the line `BS` crosses the circle: that is the position the eyes are looking for. Try it again with a different triangle.
:::
