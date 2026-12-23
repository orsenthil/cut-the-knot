---
game: Four stiff rectangles are hinged at their corners, and copies of the group tile the plane.
howToPlay: Drag A, B or C with a mouse or finger, or focus a dot and use the arrow keys. Change the sliders and press Stretch to see how the pattern reacts.
---

The page calls this a model of an auxetic material: something that gets thicker, not thinner, when you pull it. The applet builds the model from four rectangles and asks what happens when their hinges turn.

## Four rectangles on a parallelogram

Drag A, B or C. The fourth corner D is placed so that ABCD is a [parallelogram](wiki:Parallelogram): `D = A + C &minus; B`. One rectangle hangs off each side. The applet turns a side through a quarter turn to get the second direction, then scales it by the slider value `alpha` on sides AB and CD and `gamma` on sides BC and DA. A quarter turn makes the two directions perpendicular, so every tile stays a [rectangle](wiki:Rectangle), even while the hinge rhombus opens and the tiles swing. Setting the two sliders differently gives rectangles of two shapes, not just rotated copies of one.

## Why the copies fit exactly

Write `u = B &minus; A` and `w = C &minus; B`. Comparing the corners of neighbouring tiles gives four translation steps; the logic test checks them for every slider pair and thousands of random hinges:

> `v02 = (v01 + v03) / 2` &nbsp;and&nbsp; `v13 = (v01 &minus; v03) / 2`.

Because the half-steps land on tile corners too, translating the group of four by the lattice vectors `v01` and `v03` fills the plane with no gaps. That is what the Layers control draws: more and more rings of the same [tessellation](wiki:Tessellation).

## What stretching really does

With the hinges locked, the sides AB and BC keep their lengths. Let `k = |u &times; w|` be the area of the hinge parallelogram; opening a narrow rhombus makes `k` grow. The four tiles inside one repeat cover `2(alpha|u|&sup2; + gamma|w|&sup2;)` of a cell whose area is

> `cell = 2(alpha|u|&sup2; + gamma|w|&sup2;) + 2k(1 + alpha&middot;gamma)`.

The covered part cannot change, so as the hinge opens the cell grows and the fraction of it covered falls. That is the page's "lowering density". The logic test checks this for all 22 &times; 22 slider pairs and 41 hinge angles: the cell grows and the density falls in every single case. With `alpha = gamma = 1` the dancing squares also grow in both lattice directions, which is the [negative Poisson ratio](wiki:Poisson_ratio) the article describes.

## Where the applet is looser than the story

The live page embeds the applet with `Loose=1`, so normally you may drag all three corners freely; tick Lock hinges to get the fixed-side model the article talks about. Also, the page says stretching always increases thickness. That is true for squares and for the starting sliders, but at extreme slider pairs one lattice direction eventually turns back while the cell still grows and the density still falls. The logic test finds that counterexample, so this page states the exact claim instead of the blanket one. (The applet also contains a second layer-growing routine that its Compute() never calls; it has no effect on what you see.)

:::tip
Set both sliders to 1, tick Lock hinges, press Reset and then Stretch a few times: watch the spaces between the squares open in both directions.
:::
