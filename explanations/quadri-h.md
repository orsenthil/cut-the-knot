---
game: "Four lines cross and make six points and four triangles. Drag them about: the four triangles' special centres never leave one straight line."
howToPlay: Drag any dot, or a line, or focus a dot and use the arrow keys. Tick the boxes to show each part, and press Reset to put the lines back.
---

Four straight lines, no two parallel and no three through one point, make a [complete quadrilateral](wiki:Complete_quadrilateral): six crossings and four triangles, one for each line left out. The page lists a surprising number of things that stay true however you drag the lines. Tick the boxes to see each one.

## Six points, three diagonals

Four lines cross each other in `4·3/2 = 6` points. Joining opposite crossings gives three diagonals, and their midpoints lie on one line, the [Newton line](wiki:Newton_line) (tick Mid diagonals, then Midline). Each diagonal is also cut *harmonically* by the other two: if the two ends are A and B and the cuts are P and Q, the [cross ratio](wiki:Cross-ratio) `(A,B;P,Q)` is exactly `-1`. Equivalently `1/AP + 1/AQ = 2/AB` for directed lengths from A. The test checks the cross ratio on every figure it tries.

## The orthocentre line

Each choice of three lines is a triangle, and each triangle has an [orthocenter](wiki:Orthocenter). The four orthocenters are always collinear: the red ortholine. It is perpendicular to the Newton line (this is the Gauss–Bodenmiller theorem), and it is also the common [radical axis](wiki:Radical_axis) of the three circles drawn on the diagonals as diameters. That means any point of the ortholine has the same power `PX² - r²` for all three circles. So when two of the circles meet, their meeting points have power zero on the third circle too: all three circles pass through the same two points, both on the ortholine. Tick Diagonal circles to see them.

## Miquel's point

The four circumcircles (one for each triangle) also meet in a single point, the [Miquel point](wiki:Miquel%27s_theorem). Tick Circumcircles and drag a line: all four circles keep passing through it. The test checks, on every figure it tries, that the point is on all four circles.

## Nine-point centres and Euler lines

The [nine-point centre](wiki:Nine-point_center) N of a triangle is the midpoint of its orthocenter H and circumcenter O, and H, N, O lie on the [Euler line](wiki:Euler_line). Draw the perpendicular from each of the four N to the line its triangle leaves out: the four perpendiculars meet in one point, and that point is on the ortholine (tick 9 point centers and Morley's). Another surprise: if the Euler line of one triangle is parallel to its omitted line, the same is true for all four triangles at once. The test pins that down by rotating one line until the condition holds and checking all four.

:::tip
Tick Orthocenters and Ortholine, then drag one point: the four dots slide along the orange line. Now tick Midline and Diagonal circles: the violet line stays perpendicular to the red one, and the circles keep crossing on it.
:::

This port keeps the applet's start positions, its `W = width/5` and `H = 100` offsets for the four translated triangles, its order of triangle vertices, and the `|det| &lt; 1` guard that treats nearly parallel lines as not meeting. The page's own applet is embedded at 640×460. The modern look, the Reset button, the point labels and the SVG handles are new; the 15 checkboxes and what they draw are the applet's.
