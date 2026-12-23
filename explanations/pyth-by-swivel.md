---
game: The squares on the sides of a right triangle come apart and swivel into a square on the long side; there is nothing to win or lose.
howToPlay: Drag A, B, C or the triangle itself. You can also focus a point and use the arrow keys, with Shift for bigger steps. Press Step to watch the four stages, Show names for labels, and Reset to begin again.
---

Move one corner of the triangle and the pieces keep fitting together. The applet walks through a proof credited to J. E. Böttcher; the [original cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PythBySwivel.shtml) still embeds the Java applet, so these rules come from the live page as well as its bytecode.

## What the four steps do

Start with a [right triangle](wiki:Right_triangle) `ABC` and a square on each leg. Step 1 cuts those two squares in half and slides the halves towards a new place. The dashed line is the perpendicular bisector of `EF`: a half turn in space about it flips one half over, swapping `E` with `F`, `D` with `D'`, `G` with `G'`, `C` with `C'` and `L` with `M`. That move leaves the plane, which is why the page calls it non-planar. Step 2 recolours eight small triangles. Step 3 makes a [quarter turn](wiki:Rotation) of two blue pieces about `A` and `D'`; the logic test checked that `F → C'`, `M → M'`, `B → G'`, `G' → B`, `E → C` and `L → L'` at 90 degrees.

## Why the pieces make a square

Write `a = AC`, `b = BC` and `c = AB`. Because `C` rides on the circle with diameter `AB`, the angle at `C` is right and `a² + b² = c²`. The square `AB D' G'` on the long side has side `c` and [area](wiki:Area) `c²`. The two blue triangles have total area `a·b` and the four red triangles have total area `c² − a·b`, so all six exactly fill that square. The test confirmed these equalities on 652 triangles from a lattice sweep and random drags, with the largest Pythagorean error below `1e-9`.

One correction to the page's phrase "various configurations": the applet uses fixed rotation directions, so the dissection tiles the square only while `C` stays on the side of `AB` where the picture starts. If `C` is dragged to the other side, the pieces overlap instead. The test counts 333 good-side and 319 mirrored positions and asserts both behaviours.

## What is faithful, and what is new

The page calls this Proof #36 and credits J. E. Böttcher, quoted by Nelsen in *Proofs Without Words II*, p. 6; it also lists Andrew Percy &amp; Alistair Carr, *Leaning on Socrates to derive the Pythagorean Theorem*, Australian Mathematics Teacher 66 (2), 2010, 8–12. The page itself gives no formula; the identity and the linked [Pythagorean theorem](wiki:Pythagorean_theorem) come from its collection-link. The applet has only a "Show names" checkbox and a "Step" button, locks Step during an animation of `trunc(|AB| / 2)` frames, and cycles 0 → 1 → 2 → 3 → 0; all are kept here. This port draws with SVG and site colours instead of AWT panels, adds a faint Thales circle and narration, and holds the picture still when the hypotenuse is shorter than two board units, where the original divides by zero.

:::tip
Drag `C` close to `A` so one leg almost vanishes, then press Step four times and watch the same pieces return to their first places.
:::
