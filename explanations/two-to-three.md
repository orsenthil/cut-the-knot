---
game: Drag the corners of a triangle and slide a point along one side; two special lines and two lines parallel to them cut a new segment into three equal pieces.
howToPlay: Drag A, B, C or P with a mouse or finger, or focus a point and use the arrow keys. P slides along AC. Press “Check the thirds” to test the three pieces.
---

Slide P anywhere along AC and the whole picture moves: E and F slide along their sides, and EF changes length and direction. Yet the two medians always cut EF at exactly its third-points. Two become three — the position of P drops out of the answer.

## Two medians meet at the centroid

A [median](wiki:Median_(geometry)) joins a corner to the midpoint of the opposite side. Here K is the midpoint of BC and L is the midpoint of AB, so AK and CL are two medians. They cross at O, the [centroid](wiki:Centroid), and the crossing is never in the middle:

> `AO : KO = 2 : 1` &nbsp;and&nbsp; `CO : LO = 2 : 1`.

Turn on the hint to see O, and the medians in full. That 2:1 split is the engine of everything below.

## Parallels through P reach E and F

The line through P parallel to AK meets BC at E, and the line through P parallel to CL meets AB at F. Let Q be where PF crosses AK again, and R where PE crosses CL. Because PE is parallel to AK, triangles CER and CKO are [similar](wiki:Similarity_(geometry)), and so are CRP and COA. Matching corresponding sides gives

> `ER/KO = CR/CO = PR/AO`, &nbsp;so&nbsp; `PR/ER = AO/KO = 2`.

Now look at triangle EFP. The point N, where EF crosses CL, lies on EP at R, and NR runs parallel to FP, so triangle ENR is similar to EFP. With `PR/ER = 2` you get `FN/NE = 2`, hence

> `NE = EF/3`.

## The same trick at the other end

Swap the roles of the two medians: PF parallel to CL makes the matching pairs of similar triangles at the F end, and the point M where EF crosses AK satisfies `FM = EF/3`. What is left in the middle is then forced:

> `FM = MN = NE = EF/3`, &nbsp;in the order F–M–N–E along EF.

Coordinates say the same thing without pictures. Put P at a fraction `t` of the way from A to C, and measure points in the directions AB and AC. Then E and F have simple coordinates, M comes out at exactly `1/3` of the way from F to E and N at exactly `2/3` — `t` cancels. This works for every genuine triangle because midpoints, parallels, intersections and ratios along a line survive any [affine transformation](wiki:Affine_transformation): stretching or shearing the triangle cannot spoil equal thirds.

## Where the claim needs its conditions

The trisection holds only when A, B and C form a genuine (non-flat) triangle and P lies *strictly between* A and C, on the side itself. At the endpoints it breaks: if P = A then F = A and E = K, so EF is the median AK itself, M is not a single point, and only N (= O) cuts it, in the ratio 2:1; if P = C the mirror-image thing happens with CL. A flat, collinear triangle is worse still — the “two” medians coincide and O is not defined at all. And if P were allowed onto the line AC beyond the segment, the line intersections would still land at the thirds of the extended EF, but E or F would have left its side; they are on BC and AB as pieces of the sides exactly when P is between A and C.

:::tip
Turn on “Show hint” and drag P close to A, then close to C: E and F move a lot, EF changes shape, and the thirds still match. Press “Check the thirds” at each stop.
:::
