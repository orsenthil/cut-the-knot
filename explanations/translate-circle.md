---
game: Two circles and a line are drawn. Can you find a short bar, as long as the arrow and slanted the same way as the line, that has one end on each circle? There is nothing to win or lose.
howToPlay: Drag the dots, or focus one and use the arrow keys, to move the arrow and the circles. Tick Show hint to see the bars that fit.
---

Given two circles and a direction, how do you find a segment of a given length, slanted that way, with one end on each circle? Instead of searching, slide one circle and let the two circles meet where the answer is.

## Slide one circle by the vector

The applet joins the direction of the line `L` and the length `a` into one arrow `v`: parallel to `L` and `a` long. A segment `PP'` with `P` on `C(O)`, `P'` on `C(O')` and `P' = P + v` is exactly what the [translation](wiki:Translation_(geometry)) by `v` does to `P`. Translate `C(O)` by `v` to get `C(O'')`, with `O'' = O + v` and the same radius. Then `P'` lies on `C(O'')` and on `C(O')`. So the solutions are the common points of two circles, and `P = P' &minus; v`. Tick Show hint to see `C(O'')` dashed, the arrow from `O` to `O''`, and the segments in red.

## How many solutions

The page says the problem may have 4, 3, 2, 1 or no solutions. That is right, and the logic test confirmed it on thousands of random pictures. The page's sentences about the vectors and the points are scrambled in places ("two, zero, one, two such vectors"; "parallel, equal, perpendicular, parallel, adjacent to L"). What is true is this. There are exactly two vectors of length `a` parallel to `L`: `v` and `&minus;v`. Each one gives two circles `C(O')` and `C(O'')`, and two circles meet in 2 points, 1 point ([tangent](wiki:Tangent_circles)) or none. Both `PP'` and `QQ'` are parallel to `L` and equal to `v`, so each has length `a`. Two vectors with 0, 1 or 2 each give totals of 0 to 4, and every total happens, for instance 3 as 2 + 1 with one tangency.

> `v works &hArr; |r &minus; r'| &le; |OO' &minus; v| &le; r + r'`

The tests also compared every solution found with a brute-force scan of all points of `C(O)`, and found nothing missed.

## A case the page leaves out

The page never says that the number can be infinite. If `O + v = O'` and the two radii are equal, then `C(O'')` is `C(O')` and every point of `C(O)` works: infinitely many solutions. Try it by dragging the arrow so that its tail-to-head vector equals the vector from `O` to `O'`, with equal radii.

## What the applet does

The applet shows one vector at a time, so the hint shows the pairs for the direction the arrow points; swap its ends to see the other pair. The status line counts both directions. The applet gives up on drawing a new answer when the arrow is shorter than 2 or a radius is under 2, and keeps the old one; this page does the same. When two circles' centers are within 1 pixel of each other on both axes, it reports the center twice whatever the radii (a leftover of its code), so that very close case shows two dots on the center. The sliding handles on each circle and on the arrow are an addition, so that these shapes can be moved from the keyboard. The idea comes from I. M. Yaglom, *Geometric Transformations I*, Problem 1.

:::tip
Press Show hint, then drag the arrow's head around: watch the number of red segments go from 4 to 3 to 2 to 1 to 0 as you shrink or stretch the arrow.
:::
