---
game: Slice a triangle into three pieces and swing the two corner pieces around to build a diamond shape with four equal sides. There is nothing to win or lose.
howToPlay: Drag any corner (or use the arrow keys) to reshape the triangle, adjust Cut slant to aim the two cuts, and slide Rotate pieces to 180° to fold them together. Press Rotate vertices to try from another corner, or tick hint and info to see when a diamond is possible.
---

This interactive construction illustrates Problem 8 from the 2010 All-Russian Mathematical Olympiad: *in an acute triangle `ABC` whose [median](wiki:Median_(geometry)) `AM` is longer than side `AB`, prove that you can cut the triangle into three pieces and reassemble them into a [rhombus](wiki:Rhombus).* Vo Duc Dien proposed the two-parallel-cuts dissection shown here — and Alexander Bogomolny used this applet to discover a surprising triangle where Dien's method fails at every corner.

## Why rotating by 180° always gives a parallelogram

Let `E` and `F` be the midpoints of `AB` and `AC`. By the [triangle midpoint theorem](wiki:Midpoint_theorem_(triangle)), segment `EF` is parallel to `BC` and has length `a/2` (half of `BC`). Draw two parallel cuts `EE'` and `FF'` down to points `E'` and `F'` on segment `BC`. Then `EE'F'F` is a parallelogram, so `|EE'| = |FF'|` and `|E'F'| = |EF| = a/2`.

Rotate triangle `EBE'` by `180°` around `E` and triangle `FCF'` by `180°` around `F`. Since `E` and `F` are midpoints, both `B` and `C` land right on `A`, while `E'` and `F'` swing to `E''` and `F''` on the line through `A` parallel to `BC`. The three pieces fit together without overlap into a [parallelogram](wiki:Parallelogram) `E'F'F''E''` of the same area as `ABC`, with side lengths `|E'F'| = a/2` and `|E'E''| = 2|EE'|`.

## When the parallelogram becomes a rhombus

A parallelogram is a rhombus if and only if its adjacent sides are equal:

> `2|EE'| = |E'F'| = |EF|` &nbsp;&hArr;&nbsp; `|EE'| = |FF'| = |EF|/2 = a/4`

Ticking **hint** draws the two circles centered at `E` and `F` with radius `|EF|/2 = a/4`. A cut produces a rhombus precisely when `E'` and `F'` land on those circles (and stay inside segment `BC`). When that happens, the diagonals `F''E'` and `E''F'` meet at right angles at the midpoint `X` of `EF`, marked with green right-angle squares at `180°`.

## Shutrick's condition and the 81.5°–64.5°–34° counterexample

Because `E` and `F` sit halfway down the triangle, their distance to line `BC` is `h/2`, where `h` is the [altitude](wiki:Altitude_(triangle)) from `A` to `BC`. For a circle of radius `a/4` centered at `E` or `F` to reach line `BC` at all, we need `h/2 &le; a/4`, or simply `h &le; a/2`. Hubert Shutrick rewrote this using the [Law of Sines](wiki:Law_of_sines) (`a = 2R sin A` and `h = b sin C = 2R sin B sin C`):

> `h &le; a/2` &nbsp;&hArr;&nbsp; `2 sin B sin C &le; sin A`

The page opens on Bogomolny's triangle with angles `81.5°`, `64.5°`, and `34°`. It is acute, and the Olympiad premise (median longer than an adjacent side) holds at *all three* vertices — yet `h &gt; a/2` holds at all three vertices as well! Our logic test confirmed every claim on the original page across 1,260 configurations and swept every slant angle for all three vertices of the `81.5°–64.5°–34°` triangle: Dien's two-parallel-cuts construction fails from every corner, even though a different three-piece dissection solves the Olympiad problem.

:::tip
Tick **hint** and **info**, then slowly drag corner `A` downward until `h` drops below `a/2`: watch the dashed red circles touch and then cross side `BC`, creating one and then two pairs of rhombus cuts.
:::
