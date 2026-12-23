---
game: Two triangles always keep the same shape, and a third triangle drawn partway between them keeps that shape too.
howToPlay: Drag the dots, or use the arrow keys, to move the corners. Slide the bar to move the third triangle, and tick Show angles for a hint.
---

Three triangles, and all of them the same shape. One number is enough to describe that shape, and one slider is enough to move the third triangle without ever breaking the match.

## One number says the whole shape

Think of each corner as a [complex number](wiki:Complex_number). For a triangle ABC the single number

> `r = (B &minus; A) / (C &minus; A)`

records both how long AB is compared with AC and the turn from AC round to AB. Two triangles whose corners are listed in the same direction are [directly similar](wiki:Similarity_(geometry)) exactly when their `r` agree. The logic test confirms this over thousands of random pairs.

## The middle triangle keeps the shape

Pick a fraction `&lambda;` and put a point `&lambda;A + &mu;A'` (with `&mu; = 1 &minus; &lambda;`) on the line AA', and likewise on BB' and CC'. The page writes the direct-similarity condition as a [determinant](wiki:Determinant):

> `| A A' 1; B B' 1; C C' 1 | = 0`

Replacing the middle column by `&lambda;&middot;(A,B,C) + &mu;&middot;(A',B',C')` only multiplies the determinant by `&mu;`, so it is still zero: the divided triangle is directly similar to both. This is the Fundamental Theorem of Directly Similar Figures, and it works for any number of corners. The test checks the determinant rules, the `&lambda; + &mu; = 1` identity, and the theorem on triangles, quadrilaterals, pentagons and hexagons.

## A correction about mirror images

**Correction to the original page.** It says two triangles are "similar iff `(B&minus;A)/(C&minus;A) = (B'&minus;A')/(C'&minus;A')`", and that this means the side-length ratios and the angles "are the same". Both halves need a qualifier.

The complex-ratio equality characterises *direct* similarity (same orientation, corners listed the same way round). A [mirror image](wiki:Reflection_(mathematics)) is similar in the ordinary sense — it has the same side-length ratios and the same unsigned angles — but its ratio is the complex *conjugate* `conj(r)`, not `r`, so it fails the equation. So "similar iff" is too broad: the correct statement is "directly similar iff", and equal lengths plus equal unsigned angles are *not* enough. What the ratio really encodes is equal side-length ratios *and* equal oriented (signed) angles. The test builds thousands of mirror images and confirms they keep the lengths but flip the signed angle and take the conjugate ratio.

## When is the fraction the only one?

The page also gives a partial converse, and the test confirms it is true. Keep the two triangles directly similar, but divide AA' and BB' by `&lambda;, &mu;` while dividing CC' by a different `&lambda;&#8321;, &mu;&#8321;`. That "hybrid" triangle is directly similar to ABC only when

> `(A &minus; B)(&lambda; &minus; &lambda;&#8321;)(C &minus; C') = 0`

So if the triangles are not degenerate and `C &ne; C'`, the only working choice is `&lambda; = &lambda;&#8321;`. When `C = C'` every fraction works, which is exactly why the page rules that case out. The test checks the determinant identity, that a different fraction is refused, and the excluded case.

:::tip
Slide the bar to each end: at one end the red triangle sits exactly on the first triangle, at the other on the second, and it keeps the same shape all the way.
:::
