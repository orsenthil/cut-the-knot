---
game: A triangle with three equal sides, a line through its top corner and two circles that touch the line; there is nothing to win or lose.
howToPlay: Drag the grey dot to swing the line around the top corner. Tick the boxes to show names, helper lines or radii.
---

This is an old [sangaku](wiki:Sangaku) from 1885. An [equilateral triangle](wiki:Equilateral_triangle) sits above a straight line; another line can swing about its top corner. Two circles fit into the corners. What could stay the same as the line turns?

## Equal lengths from one point

Let every side of the triangle have length `s`. The blue circle touches the base at `K` and the side `AC` at `M`; put `x = AK = AM`. Two [tangent](wiki:Tangent) segments drawn from the same point have equal lengths, which is why those two pieces match. The green circle gives `y = BL = BN`. The angle at `A` is 60°, so the centre of the blue circle, `A` and `K` form a 30-60-90 triangle: `r_a = &radic;3 · x`. The same at `B` gives `r_b = &radic;3 · y`. The logic test checked both formulas at thousands of positions, including lines that cut the base.

## Why the sum is the height

The base and the swinging line are two common tangent lines to the circles, so the stretches between their points of contact are equal: `KL = ST`. The page then reads them two ways: `ST = (s - x) + (s - y)` and `KL = x + s + y`. Setting them equal gives `x + y = s/2`, and therefore

> `r_a + r_b = &radic;3 (x + y) = &radic;3/2 · s = h`

Here `h` is the height of the triangle. The test swept a full turn of the line and confirmed every step of this chain whenever the line meets the base *outside* the triangle: `x + y = s/2`, `r_a + r_b = h`, `CM = CS = s - x` and `CN = CT = s - y`.

## A sentence the page should have added

The page says `l` is "any line through `C`". That is too broad. Swing the line so it cuts the base *between* `A` and `B`: one of `K` and `L` now lands on the base itself rather than on its extension. `KL = ST` is still true, but `KL = x + s + y` is not, so `x + y` and `r_a + r_b` change. For instance, a vertical line through `C` gives a sum of about 155.9 when the height is 90. The test checked that the sum equals the height for every line meeting the base outside, and differs when the line cuts it. This port keeps the applet's own choice of circles in both cases; it only makes the exception explicit in the status line.

:::tip
Tick "Show statement" and drag the grey dot across the middle of the base: watch one of the two height marks jump as a tangency point crosses an end of the base.
:::
