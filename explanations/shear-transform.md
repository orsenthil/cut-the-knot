---
game: A lopsided four-sided shape with two lines crossing inside it; there is nothing to win, just a picture to explore.
howToPlay: Drag any of the eight dots, or focus one and press the arrow keys. Move the slider, or tick the boxes to show names and guide lines.
---

Drag the corners or slide the shear bar and the shape changes a lot — yet a pair of numbers measured along the long diagonal never stops being equal. Here is why.

## The balance that never breaks

Let `I` be where the diagonals `AC` and `BD` cross. The two lines `EF` and `HG` run through `I` and cut the sides at `E, F, G, H`; the wings `EG` and `FH` cross `AC` at `M` and `N`. The page's claim — the [Butterfly theorem](wiki:Butterfly_theorem) in a quadrilateral — is:

> `1/IM − 1/IA = 1/IN − 1/IC`

The logic test checked this over every convex quadrilateral it could build (250 of them) and all 211 positions of the shear slider; both sides agree to within a ten-millionth. The distances here are ordinary lengths along `AC`.

## Why a sideways slide changes nothing

A [shear](wiki:Shear_mapping) parallel to `AC` (one of the [affine transformations](wiki:Affine_transformation)) fixes every point that lies on `AC` and moves every other point sideways by an amount proportional to its distance from `AC`. The points `A, C, I, M, N` all sit on `AC`, so they never move — and the equality above is built only from distances between them. The logic test confirmed a generic point on `AC` is fixed by the applet's shear formula, and that `A, C, I, M, N` stay put at every slider value.

## Sliding until the diagonals stand square

Because the equality survives any shear, you are free to pick a convenient one. Choose the shear that makes `AC` and `BD` perpendicular: an [orthodiagonal quadrilateral](wiki:Orthodiagonal_quadrilateral). Proving the theorem for that one shape then proves it for every shape. The logic test found such a shear for 150 random quadrilaterals and checked the diagonals really became perpendicular while the equality still held. (The shear the proof needs can be larger than the slider's −1 to 1.1 range — it is a proof device, not a setting you can always dial in.)

## The rest is a sketch

For the square-on case the page sketches a proof with an [inversion](wiki:Inversive_geometry) centred at `I`, which turns the four sides into four circles whose [radical axes](wiki:Radical_axis) are perpendicular, then finishes with trigonometry. That is a proof outline rather than a numeric claim, so the logic test has nothing to check there; the equality itself, and the shear that preserves it, are what we verified.

:::tip
Try ticking Guides: the faint lines show which way each point slides under the shear. Then move the slider slowly from one end to the other and watch the two fractions stay locked together.
:::
