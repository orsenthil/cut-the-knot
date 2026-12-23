---
whatItShows: A propeller built from four similar triangles. Move any of the six points; the blue triangle through three midpoints keeps the same shape.
howToPlay: Drag a round dot, or focus it and use the arrow keys (hold Shift for bigger steps). Reset returns to the opening picture; New shape starts a fresh one.
---

This is the **asymmetric propeller**: three triangles similar to a fourth are attached to its corners, and the midpoints of three joining segments are connected. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/AsymmetricPropeller.shtml) now shows a GeoGebra version instead of the Java applet, so this port follows the applet's own drawing code as the 2006 Wayback copy of that page embedded it (Propeller2, 500 by 400 pixels). The geometric claims below are measured by the logic test; the notes on the applet's code come from its bytecode.

## Six points and one similarity

Start with any triangle `A0 A1 A2` and let `G` be its [centroid](wiki:Centroid). The applet sets `P_i = 2A_i &minus; G`, the reflection of G in A_i, so A_i is the midpoint of `G P_i`. At each corner it applies the one [similarity](wiki:Similarity_(geometry)) centred at A_i that sends A_(i+1) to A_(i+2); P_i goes to L_i. A similarity can rotate and stretch but never turns a figure over, so triangle `A_i P_i L_i` is directly similar to `A0 A1 A2`, matching A_i to A_i, P_i to A_(i+1) and L_i to A_(i+2). All four triangles have the same orientation, and the test checks that in every sampled position.

## The midpoint triangle

Join `P_(i+1)` to `L_i` and take the [midpoint](wiki:Midpoint) M_i. The blue triangle is `M0 M1 M2`. The page's theorem says it is similar to the four triangles above &mdash; and it is, in every position, but the matching is shifted: M0 matches A2, M1 matches A0 and M2 matches A1. The test compares the complex ratios `(M1 &minus; M0)/(A0 &minus; A2)` and `(M2 &minus; M0)/(A1 &minus; A2)` and finds them equal.

## Why complex numbers make it short

Write points as [complex numbers](wiki:Complex_number). The similarity at A_i multiplies by `k_i = (A_(i+2) &minus; A_i) / (A_(i+1) &minus; A_i)`, so `L_i = A_i + k_i (P_i &minus; A_i)`. The page's proof models the four similar triangles on a generic one with sides `1`, `k` and `1 &minus; k`, placed by complex factors a, b, c, d, and writes the midpoint triangle as X, Y, Z:

> <code>X = (ka + a &minus; c + kd)/2
> Y = (a &minus; (1&minus;k)c &minus; kb)/2
> Z = ((a &minus; c + d) + (a &minus; (1&minus;k)c + (1&minus;k)b))/2</code>

Subtracting gives

> <code>YZ = (a + b &minus; c + d)/2
> YX = k(a + b &minus; c + d)/2
> XZ = (1&minus;k)(a + b &minus; c + d)/2</code>

so XYZ has the same three side ratios as the generic triangle and is similar to it. The test checks those three identities with random complex a, b, c, d and k; they hold exactly.

## What the applet did, and what this page does

The applet's own flags are mostly leftovers: `UseColor` is set true and never read, `PointIsEligible` is defined but never called, and `ShowNames` is always false (it only keeps the P names hidden). Every filled triangle was a fixed dark green, the midpoint triangle blue, and the six points two-pixel black dots. Here the six points are labelled handles, a drag is kept on the board with that two-pixel margin, a drag that would put two A corners on one spot is refused (the applet divides by their distance and draws nothing), and Reset and New shape are added. There is nothing to win or lose.

:::tip
Drag a P point towards the edge: the blue triangle stretches with it but keeps ABC's shape. Then flatten ABC by dragging one A corner towards the opposite side: the blue triangle flattens with it.
:::
