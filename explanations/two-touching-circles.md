---
game: Two circles touch at one point, and a straight line through that point meets each circle once more.
howToPlay: Drag the centres, the touching point, or the dot that aims the line. Tick the boxes to show the names, the full joins, or marks that hint at why.
---

Two circles just touch at `A`. A line through `A` cuts each circle once more, at `B` and `C`. Join `B` back to centre `P` and `C` back to centre `Q`: the two joins, `BP` and `CQ`, are parallel &mdash; however the line is turned, and whatever sizes the circles are.

## Each triangle has two equal sides

`PA` and `PB` are both radii of the first circle, so they are equal. `QA` and `QC` are radii of the second, so they are equal too. Triangles `BAP` and `CAQ` are therefore each [isosceles](wiki:Isosceles_triangle): in the first, the equal sides meet at `P`, so the base angles at `A` and `B` are equal; in the second they meet at `Q`, so the base angles at `A` and `C` are equal.

## Vertical angles, then parallel lines

Two straight lines cross at `A`: the line of centres `PQ` and the line `BC`. Opposite angles there are [vertical angles](wiki:Vertical_angles), and vertical angles are equal, so angle `BAP` equals angle `CAQ`. Put that beside the isosceles triangles above and the other pair of base angles matches too: angle `ABP` equals angle `ACQ`.

Now look at lines `BP` and `CQ` cut by the [transversal](wiki:Transversal_(geometry)) `BC`. The equal angles `ABP` and `ACQ` sit on opposite sides of `BC`, inside the strip between the two lines: they are alternate interior angles. Equal alternate interior angles mean the lines are [parallel](wiki:Parallel_(geometry)). So `BP &parallel; CQ`.

## One flip and resize does it in a step

There is a shorter way to see the same thing. `A` sits between `P` and `Q`, so the rays `AP` and `AQ` point in opposite directions. A [homothety](wiki:Homothety) centred at `A` with ratio `&minus;QA/PA` flips and rescales the picture: it sends `P` to `Q`, the first circle to the second, and `B` to `C`. A flip and resize sends a line to a parallel line, so line `PB` goes to a line through `C` parallel to it &mdash; which is line `CQ`.

## Two lines where the triangles flatten

The triangle argument above needs `B`, `A` and `P` to make a genuine triangle, and it holds only because `A` lies on the line of centres &mdash; circles touching at `A` always have that property. Off that line the claim can fail: `BP` and `CQ` need not be parallel. Two turns of the line flatten the triangles but keep the conclusion. If the line through `A` is the line of centres itself, `B` and `C` are the points opposite `A` on their circles, and both joins lie on that same line. If the line is perpendicular to the centres&rsquo; line &mdash; the common tangent at `A` &mdash; then `B = C = A`, and the joins are the lines `PA` and `QA`, again the same line.

:::tip
Drag the aiming dot slowly round a full turn and watch `B` and `C` run round their circles. Then tick **Show statement** to stretch the joins into full lines, and **Show hint** to see the equal sides and matching angles.
:::
