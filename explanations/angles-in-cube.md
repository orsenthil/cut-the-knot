---
game: "This is a picture, not a game: it shows two special angles hidden inside a cube."
howToPlay: Press 60° or 120° to choose the picture, then 2 segments or the larger button to show all the joins. Drag the cube or a numbered point to turn it, or use the arrow keys.
---

A [cube](wiki:Cube) hides two neat angles. Join three corners across its faces and you get 60°. Join the midpoints of six edges and you get a flat hexagon whose angles are 120°. Turning the cube changes how the joins look on the page, but never the true angles between them.

## Face diagonals make 60°

Name the bottom corners A, B, C, D round the face and the top corners E, F, G, H, with each top corner directly above a bottom one. The angle between the bottom diagonal BD and the diagonal CH, which crosses a side face, is 60°. Drawing HF parallel to BD moves the question to the corners H, C and F — and that move is the whole trick. Three joins meet there: HF on the top face, CF on a side face and CH on another side face. Each one is the [diagonal](wiki:Diagonal) of a face, so for a cube of side 1 each has length `sqrt(2)`. The triangle HCF is therefore [equilateral](wiki:Equilateral_triangle), and the angle at F between HF and CH is 60°.

The equilateral triangle is HCF, made from the three diagonals. It is not BCH: BC is a cube edge of length 1 and BH is a body diagonal of length `sqrt(3)`, so BCH has sides 1, `sqrt(2)` and `sqrt(3)`. With coordinates this is a [dot product](wiki:Dot_product): at a corner where two diagonals meet, the two direction vectors have dot product 1 and each has length `sqrt(2)`, so `cos = 1/(sqrt(2) x sqrt(2)) = 1/2` and the angle is 60°. The drawn corners sit a hair outside the faces so the diagonals show clearly; the exact corners give exactly this angle.

## Edge midpoints make a flat hexagon

Now take the [midpoint](wiki:Midpoint) of each of six edges, going round the cube so that each pair of neighbours shares a face: (0, &frac12;, 0), (&frac12;, 1, 0), (1, 1, &frac12;), (1, &frac12;, 1), (&frac12;, 0, 1) and (0, 0, &frac12;) in a unit cube. Join consecutive midpoints and every join has length `sqrt(2)/2`. K, L and M, three consecutive midpoints, are the points of the 120° question, with the angle at L.

All six points lie in one plane: each one satisfies `x - y - z = -&frac12;`. Flatness alone would not be enough to make a regular [hexagon](wiki:Hexagon) — equal sides matter too, and here every side is equal and every turn from one side to the next is the same 60°. A regular hexagon turns through 360° in six equal turns of 60°, so each inside angle is `180° - 60° = 120°`. The dot product agrees: the two joins at L point along `(-&frac12;, -&frac12;, 0)` and `(&frac12;, 0, &frac12;)`, whose dot product gives `cos = -&frac12;`, and `arccos(-&frac12;) = 120°`. Opposite points of the hexagon sit on opposite sides of the cube's centre, which is also the hexagon's centre.

## Why turning the cube cannot change the answers

An [angle](wiki:Angle) between two joins is measured in space, from their lengths and the dot product of their directions. Turning the whole cube rotates every direction together, so lengths, dot products and angles all stay the same — only the flat picture foreshortens them. The same symmetry explains why all angles of each picture match: a suitable turn of the cube carries any corner of the triangle to any other, and carries the hexagon's points two steps round at a time, so no angle can be different from the others.

:::tip
Press 6 segments, then keep pressing turn and tilt until the hexagon looks face-on and regular. Then switch to 60° and show all 3 segments: the triangle looks skinnier or fatter as you turn it, but its angles stay 60°.
:::
