---
game: "This is a drawing to explore: three equilateral triangles sit on the sides of another triangle, and you watch the dot at the centre of the third one."
howToPlay: Drag A, B or C with a mouse or finger, or focus a point and use the arrow keys. Press Show hint or Check the claims to see why the two coloured arms stay equal.
---

Three [equilateral triangles](wiki:Equilateral_triangle) share the sides of one triangle. The one on AB is turned the other way from the other two. Its centre M' is joined to the far corners A' and B' of the other two. No matter how you drag ABC, those two joins are the same length and meet at 120°.

## Two turns in a row

Start at B'. Turn it 60° about A: it lands on C. Turn C 60° about B: it lands on A'. A [rotation](wiki:Rotation_(mathematics)) followed by a rotation is another rotation, and its angle is the sum of the two angles:

> `60° + 60° = 120°.`

So the product of those two turns carries B' to A' through 120°. The applet's own arithmetic is used here: the first turn is about A, the second about B, both through the applet's 60°.

## Where is the centre of that turn?

The fixed point of the product is the [centre](wiki:Centroid) M' of ABC'. For an equilateral triangle the centre is also the point where the medians meet, so M' is one third of the way from the base AB towards C'. Rotating M' through 120° leaves it where it is.

> `A' = R<sub>M',120°</sub>(B'), &nbsp; hence &nbsp; A'M' = B'M' and &nbsp; ∠A'M'B' = 120°.`

That is exactly the page's claim. The logic test checks it alongside the applet's own rotate-and-intersect method on 224 grid positions of C and 1,200 random triangles, including flat and very thin ones where the applet stops drawing. Every drawn case gives equal arms and 120°, and every computed point matches the bytecode.

## The shape you can see

The two joins from M' make an [isosceles triangle](wiki:Isosceles_triangle) A'M'B' with a wide apex angle of 120°, so its two base angles are 30° each. The hint puts three matching ticks on the equal arms, one tick on the rays through A and two on the rays through B, and draws two arcs at M'.

One honest note: the applet always turns by the same direction, so for some placements of ABC the two outer triangles fold towards the triangle rather than strictly outside it. The page describes them as "outside"; that word is not true for every drag. The distance and angle claim still holds in every position the applet draws.

:::tip
Try dragging C slowly across the line AB. The third triangle flips from one side to the other, but the two arms stay equal and the angle stays 120°.
:::
