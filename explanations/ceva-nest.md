---
game: Build one triangle inside another, then a third inside that, and watch three lines meet in one spot.
howToPlay: Drag any of the five dots with a mouse or finger, or focus a dot and use the arrow keys. Press Check the claim, and use the buttons to show names or the proof points.
---

Choose a point inside a triangle and draw lines from the three corners through it. The places where those lines hit the far sides make a new triangle. Do it again with a second point, and something unexpected happens: lines joining matching corners of the first and last triangles always pass through a single point. Drag the dots and see if you can break it.

## The first cevian triangle

A line from a corner of a triangle to the opposite side is called a [cevian](wiki:Cevian). For a point P, the three cevians through it land at Q1, Q2 and Q3; those three points form the [cevian triangle](wiki:Cevian_triangle) of P. [Ceva's theorem](wiki:Ceva%27s_theorem) says why the lines met at P in the first place: the three ratios along the sides multiply to `1`. The logic test measures that product for hundreds of positions, including points outside the triangle.

## Nest a second triangle

Now take a second point Q and do the same thing inside triangle Q1Q2Q3. Its cevian feet are R1, R2 and R3. The claim on the original page is that triangles P1P2P3 and R1R2R3 are [perspective](wiki:Perspective_(geometry)) from a point: `P1R1`, `P2R2` and `P3R3` meet at the dot called X here. The test checks this over hundreds of diagrams, with P and Q inside, outside and near the edges. The three crossings of the lines agree to within rounding, and both Ceva products stay equal to `1`.

## Why the meeting survives

Turn on Show proof points to see S and T. S<sub>k</sub> is where the cevian from P<sub>k</sub> cuts the far side of the Q triangle; T<sub>k</sub> is where the line from P<sub>k</sub> to R<sub>k</sub> cuts the far side of the P triangle. A [cross-ratio](wiki:Cross-ratio) keeps its value when four points on a line are projected from another point. Applying that three times turns the Ceva product of the Q triangle into the Ceva product for the lines P<sub>k</sub>T<sub>k</sub>. Since the first is `1`, so is the second, and Ceva's theorem gives the common point. The logic test checks that cross-ratio equality for every pair of proof points it can compute.

## What the applet draws

The original applet had five draggable dots, and two check boxes named Show names and Show extra: they did exactly what the two buttons here do. It placed X at the average of the three pairwise line crossings. If two lines are almost parallel, that crossing is unreliable, so this page stops drawing the construction and asks you to move the dots apart. The puzzle was proposed by H. Glicher and solved by Daniele Donini in <cite>Mathematics Magazine</cite>.

:::tip
Try putting P and Q outside the outer triangle, or make the triangle very flat. The three lines still find X.
:::
