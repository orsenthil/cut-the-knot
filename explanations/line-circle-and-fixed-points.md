---
game: Move a point on a line and watch where a circle crosses another circle; see whether a straight line always goes through one unmoving spot. There is nothing to win or lose.
howToPlay: Drag P, Q, V or O, or focus a point and use the arrow keys. Tick the boxes to show the fixed point, the extra circle and the names.
---

This picture comes from Problem 3 of the 2007 Irish Mathematical Olympiad. Move V along the line and the circle through P, Q and V moves too. Yet the line through the two crossing points keeps going through one unmoving spot. The logic test checked this on thousands of layouts; the spot stays put every time.

## Two ways to say the same thing

The original problem lets R wander on the circle and defines V as the other meeting point of the circle through P, Q, R with the line. The applet swaps the two: V is the point that moves on the line, and R is where the circle through P, Q, V meets the given circle again. Each point fixes the other, so the two statements are the same puzzle.

## Where the unmoving spot is

Push V far away along the line. The circle through P, Q, V flattens towards the straight line PQ, so R tends to the second point where PQ meets the given circle. Call it R∞. As V goes far away, the line VR becomes the line through R∞ parallel to QV. The fixed spot S is the other place that parallel meets the circle. Because QV is a straight line, S never changes when V moves. The test checked that the constructed S is this spot in every well-behaved case.

## Three circles through one point

Pick one position of V and call it V′. The three circles through P — the given circle, the circle through P, Q, V and the circle through P, Q, V′ — all pass through the same point P. Such circles are called [concurrent](wiki:Concurrent_lines). The page uses a property of concurrent circles: choose V′ where the line SP meets QV, and the circle through P, Q, V′ just touches the given circle at P. Tick the Hint box to see that tangent circle, and the Statement box to see S and the line PS. The applet chooses V′ this way itself; the maths test confirms the tangency over the whole grid.

:::tip
Tick Fixed point, then drag V back and forth. The line VR swings around S without ever leaving it. Move Q and the line with it: S stays on the circle and waits for you.
:::
