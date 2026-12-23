---
game: "Two four-sided shapes grow on two sides of a triangle. Watch the red dot: it always sits halfway between the shapes' far corners."
howToPlay: Drag A, B or C with a mouse or finger, or focus a point and use the arrow keys. Move the two sliders to change the shapes, then press Check the claim.
---

Start with Bottema's picture: two squares share a corner of a triangle, and the point halfway between their far corners never moves. This applet asks a bigger question. What if the squares are stretched and tilted into two matching parallelograms? The dot still will not move.

## From squares to parallelograms

At the sliders' starting values the two flanks are [squares](wiki:Square_(geometry)). The scale slider runs from −20 to 28 and sets `K = (value + 20) / 20`, so `K` goes from 0 to 2.4. The turn slider runs from −90 to 90 and sets the angle to `value + 90` degrees, so it goes from 0° to 180°. (Those upper values come from the AWT scrollbars' `maximum − visibleAmount`: the applet declares 30 and 100 with thumbs of width 2 and 10.) Together the sliders replace the quarter turn by any complex multiplier `c = K·e^(−i·angle)`. The two four-sided flanks stay similar: one side is scaled by `K` and turned through the chosen angle, and the other side is copied from the triangle.

This is the difference from the first McWorter applet. That one keeps the squares, adds the point `D` completing `ADBC` and studies a right isosceles triangle at `D`. Here there is no `D`: the only treasure is the fixed [midpoint](wiki:Midpoint) `M`.

## Why M ignores C

Put `A` at the origin, write `B = b`, `C = g`, and treat points as [complex numbers](wiki:Complex_number). The applet constructs

> `B_a = c·g`
> `A_c = g + c·(b − g)`
> `A_b = A_c + (b − g) = b + c·(b − g).`

Now the terms containing `g` cancel in the average:

> `M = (A_b + B_a) / 2 = (c·g + b + c·b − c·g) / 2 = b·(1 + c) / 2.`

No `g` appears on the right. For a triangle anywhere on the page the same formula is `M = (A + B)/2 + c·(B − A)/2`. Moving `C` changes both flanks but not their midpoint.

## The equal angles

The angle `B_aAC` compares the rays `A→B_a = c·(C − A)` and `A→C`. The angle `BCA_c` compares `C→B` and `C→A_c = c·(B − C)`. Both are just the size of a [rotation](wiki:Rotation_(mathematics)) through the chosen angle, so the page's claim that the angles are equal holds for every slider setting with `K &gt; 0`. At the lowest scale, `K = 0`, both flanks collapse onto the triangle and those angles are no longer defined; the midpoint claim still holds. The logic test checks this exception rather than hiding it.

## What the test checks

The test writes the applet's `Compute`, `ComputePoint`, `CompleteParallelogram`, `Midpoint` and rotation a second time straight from the bytecode. It compares the two versions at all `49 × 181 = 8869` slider pairs, at a grid of positions of `C` under six settings and at 500 random triangles. In every case the two transcripts agree, the flanks close up with the same scale and angles, and the midpoint matches `b(1+c)/2`. The formula and the fixed-point claim are true, and the default settings really do give squares.

:::tip
Try pushing the scale slider to its lowest value: the flanks vanish, but the red dot stays exactly where it was.
:::
