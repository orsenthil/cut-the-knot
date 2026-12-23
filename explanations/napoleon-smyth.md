---
game: "This is a picture, not a game: put equal-sided triangles on the sides of a triangle and watch their centres make another one."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Slide Turn towards 30° to see the two blue segments and their four new points.
---

Three equal-sided triangles grow on the sides of any triangle. Their centres make a fourth equal-sided triangle, however you move the outside corners. This page follows the short proof by two turns that M. R. F. Smyth published in 2007; the original cut-the-knot page still embeds the Java applet it explains.

## What the page claims

[Napoleon's theorem](wiki:Napoleon%27s_theorem) says that the centres `A′`, `B′`, `C′` of the [equilateral triangles](wiki:Equilateral_triangle) `A″BC`, `AB″C`, `ABC″` form an equilateral triangle, whether all three point outwards or all inwards. In an equilateral triangle the [centre](wiki:Centroid) is `κ = √3/3` of a side away from each corner. The logic test measures the three centre-to-centre sides on dozens of triangles, including flat and very wide ones, for both the outward and the inward construction: they agree to within `10<sup>-7</sup>` of the drawing scale.

## The two turns

The applet's scrollbar is built with a maximum of 35 and a visible part of 5, so Java lets it show only the whole degrees `0…30`. Turn `B′C′` 30° clockwise about `A` and `A′C′` 30° the other way about `B`. At the maximum the picture names the new ends: `S` falls on `AC`, `R` on `AC″`, `P` on `BC`, and `Q` on `BC″`. Those four collinearities and the angles `∠B′AC = ∠C′AC″ = 30°` are what start the proof. The test checks both the placements and the applet's literal `0.523` radian cut-off: below it the names `P, Q, R, S` and the dashed `CC″` line are hidden, exactly as in the Java canvas.

## Why the middle triangle is equal-sided

Because the centre is `κ` of a side from a corner, the page's eight ratios all equal `κ`: `AS/AC = AB′/AC`, `AR/AC″ = AC′/AB`, `BP/BC = BA′/BC` and `BQ/BC″ = BC′/AB`. With their shared 30° angle this makes triangles `ACC″` and `ASR` [similar](wiki:Similarity_(geometry)), and likewise `BCC″` and `BPQ`. Hence `PQ ∥ CC″ ∥ RS` and `RS = κ·CC″ = PQ`. A [rotation](wiki:Rotation_(mathematics)) keeps lengths, so `B′C′ = RS` and `A′C′ = PQ`: two sides of the centre triangle match, and the same argument at the other corners gives all three. The test verifies every ratio, parallel and length on the same configurations, plus the unchanged lengths at all 31 slider settings. One edge case is worth knowing: if `ABC` is itself equilateral and the triangles point inwards, `C″` lands on `C` and the line `CC″` has zero length, so this particular ratio proof has nothing to be parallel to, though Napoleon's triangle is still equilateral.

## Small changes from the applet

The applet's `getAppletInfo()` still calls itself "Pythagorean Theorem, Proof #36", a leftover from a sibling applet. It contradicts the page and this construction, so the port follows the page and ignores that string. The AWT canvas and scrollbar became class-coloured SVG and a slider; a Reset button was added for convenience and the applet's random starting triangle is fixed so the page opens the same way each time. Nothing about the geometry, the turn range or the messages was otherwise changed.

:::tip
Set Turn to 30° and drag one corner until the triangle is nearly flat: the dashed line and the two blue segments still match, and the green centre triangle stays equal-sided.
:::
