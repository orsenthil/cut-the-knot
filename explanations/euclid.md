---
game: "Three matching triangles sit on the sides of a right triangle, and you can move the one on the sloping side. There is nothing to win or lose: watch how their sizes change together."
howToPlay: Drag the round point, or focus it and use the arrow keys. Press At the corner or Fold in to see the two special pictures.
---

The old picture is simple: build three matching triangles on the three sides of a right triangle. Move one corner and all three change together. The two small ones can fill the big one exactly — or at least that is what the applet's numbers suggest.

## Matching shapes and matching sizes

The fixed triangle has a short leg of 90 and a long leg of 180, meeting at a right angle. The green triangle is built on the sloping side from the point you move. The magenta and red triangles are copies of it turned and shrunk onto the long and short legs. In [Euclid's Elements](wiki:Euclid%27s_Elements), Book VI, Propositions 19 and 20 say that [similar triangles](wiki:Similar_triangles) have areas in the duplicate (squared) ratio of their matching sides. Here the copy on the long leg is scaled by about 0.894 and the one on the short leg by about 0.447, so their [areas](wiki:Area) scale by about 0.8 and 0.2. Those add to 1.

## Why the areas add up

For any right triangle with legs `a` and `b` and sloping side `c`, the copy on each leg is scaled by that leg divided by `c`. Its area is therefore scaled by the square of that fraction. Adding the two gives `(a/c)² + (b/c)² = (a² + b²)/c² = 1`, which is the [Pythagorean theorem](wiki:Pythagorean_theorem) in disguise. Put the point at the right-angle corner: the green triangle is then the original one, and the other two lie along the [altitude](wiki:Altitude_(triangle)) from that corner. Press At the corner to see 6480 + 1620 = 8100. The logic test checked the area law on thousands of non-thin positions.

## What the applet's numbers really do

The page says the numbers are found with the Pythagorean theorem and [Heron's formula](wiki:Heron%27s_formula), and that the two small areas add to the big one in two suggestive configurations. Both displayed sums are reproduced here: 6480 + 1620 = 8100 at the corner, and 7020 + 1800 = 8820 in the fold-in view. But the applet is not exact. It rounds the two new corners to whole pixels, its turn is `pi/6 - 0.06` rather than exactly `atan(1/2)`, and after rounding the red number it adds 45 whenever that number ends in 5 — a leftover quirk. In the fold-in view the red number was 1755 before that bump. Across all 40,401 whole-pixel points on the canvas the displayed parts add up at 15,082 of them, not at every one. The exact law belongs to the unrounded triangles; the numbers are the applet's pixel version of it.

:::tip
Try moving the point along a line parallel to the sloping side: the green number stays the same while the other two trade places.
:::
