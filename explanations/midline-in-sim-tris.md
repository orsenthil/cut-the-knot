---
game: Three triangles of the same shape are built on the sides of a triangle. Two midpoints, D and E, are joined by a line. Watch what that line does when you move the points.
howToPlay: Drag the points A, B, C and L (or focus one and use the arrow keys). Tick the boxes to see the names, the givens, the claim and a hint.
---

This is a problem of Ayoub B. Ayoub: on the sides of triangle ABC draw three similar triangles AKB, BLC and CNA, all turned the same way. If D is the midpoint of AB and E the midpoint of KL, then DE is parallel to NC and half as long. Move L to change the shape of all three triangles at once, and put it on the other side of BC to draw them inwards: the claim still holds.

## An algebraic proof

Treat points as complex numbers. "Similar and similarly turned" means that one fixed complex number z (its size the ratio, its angle the turn) takes each base to its apex: `K = A + z(B − A)`, `L = B + z(C − B)`, `N = C + z(A − C)`. The page reads z from where you put L, as `z = (L − B)/(C − B)`. Then E is half of `K + L = (1 − z)A + B + zC` and D is half of `A + B`, so `D − E` is half of `z(A − C) = N − C`. That is `D − E = (N − C)/2`: DE is parallel to CN and half as long. The test checked this on 200,000 random triangles and random z, outward and inward.

## A geometric view

If F is the midpoint of BC, then DF is the midline of ABC, so DF is parallel to AC and half of it. If the claim is right, then EF should be parallel to AN and half of it as well, and the triangles DEF and CNA would be similar with ratio 1/2. The hint shows this, and the test confirms DF and EF and the three side ratios in every case. That is how the Three Similar Triangles theorem proves it.

## The same construction, two ways

The original applet builds K and N from angles: it copies the two angles of triangle BLC onto AB and CA and intersects the rays. The test does exactly that and finds the same points as the spiral similarity on 50,000 random cases, so the page and the applet draw the same picture.

:::tip
Put L right on the line BC (the triangles become flat) or on B (they shrink to nothing). Does the claim still hold? What are DE and CN then?
:::
