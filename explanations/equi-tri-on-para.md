---
game: "This is a picture, not a game: put equilateral triangles on the sides of a four-sided shape and see where their tips land."
howToPlay: Drag A, B, C or D to change the shape, or focus a point and use the arrow keys. Tick the boxes to show names, the first triangles or the second triangles.
---

Here is a small surprise from Honsberger (pp. 278–279), as stated on the applet's cut-the-knot page: put [equilateral triangles](wiki:Equilateral_triangle) on all four sides of a parallelogram, all turned the same way; their four tips form another [parallelogram](wiki:Parallelogram). Put equilateral triangles on that one, turned the opposite way, and the new four tips land exactly on the corners you started with. The test checked all three parts of that claim on 365 shapes, including crossed, flat and tiny ones; all of them held. The live article now shows a GeoGebra figure; the Java applet this port follows is visible in the [2015 capture of the same page](https://web.archive.org/web/20151208234729id_/http://www.cut-the-knot.org/Curriculum/Geometry/EquiTriOnPara.shtml), with the `EquiTriOnPara` applet and its three checkboxes.

## Two rounds of triangles

Drag a corner and watch the corner opposite it move, so the four corners always stay a parallelogram. The first round builds X on AB, Y on BC, Z on CD and W on DA, each tip found by turning the next corner about the previous one by 60°. The second round builds P on XY, Q on YZ, R on ZW and S on WX with the turn reversed. Tick *first step* or *second step* to tint each round; the boxes match the applet's "first step" and "second step" checkboxes, and the applet's `show` parameter (set to 0 on the archived page) is the default for *names*. There is nothing to win: dragging one corner keeps the drawing true, and Reset returns it to its opening shape.

## Why the middle tips make a parallelogram

Write one sixth-turn as a [complex number](wiki:Complex_number) `c = (1 + i√3)/2`, so `1 − c = (1 − i√3)/2`. The page's formula (1) says `X = cA + (1 − c)B`, and similarly `Y = cB + (1 − c)C`, `Z = cC + (1 − c)D`, `W = cD + (1 − c)A`. A parallelogram has `A + C = B + D`. Add opposite tips: `X + Z = c(A + C) + (1 − c)(B + D) = A + C`, and the same sum comes from `Y + W`. Equal sums of opposite corners are exactly the test for a parallelogram, so XYZW always is one.

## Why the last tips land on the first corners

The second round turns the other way, so `P = (1 − c)X + cY`, and likewise for Q, R and S. Substituting formula (1) into this gives `P = (c² + (1 − c)²)B + c(1 − c)A + c(1 − c)C`. Since `c² + (1 − c)² = −1` and `c(1 − c) = 1`, that is `P = A − B + C`. The parallelogram relation says `A − B = D − C`, hence `P = D`. The same algebra gives `Q = A`, `R = B` and `S = C`: the second parallelogram is not merely equal in shape to the first, it is the very same four points. This is an [invariant](wiki:Invariant_(mathematics)) of the construction, with no need for the parallelogram to be rectangular or even convex.

:::tip
Tick both step boxes, drag A across the middle and see the two tinted sets of triangles turn in opposite directions while the green outline stays on the dashed one.
:::
