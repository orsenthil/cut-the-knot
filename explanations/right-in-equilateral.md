---
game: "This is a picture to explore, not a game: as the point P slides along the bottom line, what happens to the corners of the blue triangle ADE?"
howToPlay: Drag P, or select it and press the left and right arrow keys. The boxes show or hide the letters and a hint.
---

This problem was set at the 1980 All-Union Russian Olympiad. `ABC` is an [equilateral triangle](wiki:Equilateral_triangle). A line parallel to `AC` meets `AB` at `P` and `BC` at `M`, so `BMP` is equilateral too. `D` is the centre of `BMP` and `E` is the midpoint of `CP`. What are the angles of `ADE`? The answer is `30&deg;` at `A`, `60&deg;` at `D` and a right angle at `E`, wherever `P` is.

## Two straight tracks

Tick "Show hint" and slide `P`. `E` never leaves the line `E&prime;E&Prime;`, which joins the midpoints of `BC` and `AC` and is parallel to `AB`. `D` never leaves the line from `B` through the [centre](wiki:Centroid) `O` of `ABC`, which cuts the angle at `B` in half.

## Keeping step

The two points also move in step. Triangles `ABC` and `E&Prime;E&prime;C`, `PBC` and `EE&prime;C`, and `APC` and `E&Prime;EC` are [similar](wiki:Similarity_(geometry)) in pairs, so `E&prime;E / EE&Prime; = BP / PA`. Triangle `BMP` is a shrunken copy of `BCA` with the same corner `B`, so `PBD` is similar to `ABO` and `BD / DO = BP / PA`. If `t = BP / BA`, then `D` has gone the fraction `t` of the way from `B` to `O`, and `E` the same fraction of the way from `E&prime;` to `E&Prime;`.

## Blending two triangles

With `P` at `B`, triangle `ADE` is `ABE&prime;`. With `P` at `A` it is `AOE&Prime;`. Both are [30&ndash;60&ndash;90 triangles](wiki:Special_right_triangle), listed in matching order and turning the same way round. So in each of them the same turn about `A` and the same stretch (by `2/&radic;3`) carry `E` to `D`. Mixing the two positions in the shares `1 &minus; t` and `t` keeps that rule, so every `ADE` has the same shape. This is the theorem of three similar triangles, and the two straight tracks are the "construction lines" that make it work.

## Past the ends

As in the original applet, `P` may leave the side and travel on along the line `AB`. The tracks continue and `t` becomes negative or larger than 1, but the shape of `ADE` stays the same. The site's logic test confirmed the page's straight tracks, equal ratios, similar pairs and angles at about four thousand places of `P`, both on the side and beyond it. Added here: a Reset button and a status line, neither of which the applet had.

:::tip
Try to make the blue triangle as small as you can. Where is `P` then, and which way does `AE` point?
:::
