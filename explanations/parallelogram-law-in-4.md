---
game: Drag the corners of a blue parallelogram and watch four copies of an eight-sided picture keep the same total coloured area; there is nothing to win or lose.
howToPlay: Drag a blue dot, or focus it and press the arrow keys (Shift for bigger steps). Use All four pictures, Point names and Reset to change the view.
---

The page calls this a proof without words: an eight-sided figure is cut into coloured pieces in four different ways, and the pieces keep their total size however you move the blue parallelogram. The surprise is that a statement about lengths turns into a statement about areas. The [live cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramLawIn4.shtml) still embeds the Java applet this port follows.

## The law, in the picture's labels

The blue shape is the parallelogram `A-J-B-C`. Its sides are `AJ`, `JB`, `BC` and `CA`; its diagonals are `AB` and `JC`. The page claims that the sum of the squares on the diagonals equals the sum of the squares on the sides, and that claim is true:

> `|AB|² + |JC|² = |AJ|² + |JB|² + |BC|² + |CA|² = 2(a² + b²)`

Here `a` and `b` are the two side lengths. The [law of cosines](wiki:Law_of_cosines) gives the two diagonals as `a² + b² − 2ab·cos θ` and `a² + b² + 2ab·cos θ`; the cosine terms cancel in the sum. The logic test checked this identity on 6,000 random parallelograms and on a full lattice sweep: the worst relative error stayed below `1e-12`.

## Why an octagon has four-fold symmetry

The applet starts from the two side vectors `u = A − C` and `v = B − C` and turns each side a quarter turn to build the squares you can see at `A-C-T-S` and `C-B-Q-R`. Those turns also produce the points `P, M, N, F, H, G`. Eight of them — `A, J, B, Q, N, P, M, S` — sit on a circle-like ring with [four-fold rotational symmetry](wiki:Symmetry): spin the ring a quarter turn about its centre and it lands on itself. The test measured the landing error for every one of the 6,000 pictures; the largest was under `1e-8` board units. The page credits Douglas Rogers with the idea of growing a heptagon from the cosine-law proof into this octagon.

## Four cuts, one [area](wiki:Area)

Each corner of the board holds the same octagon with a different cut. Counting the coloured pieces exactly gives `T = a² + b² + 2(|u·v| + |u×v|)` for both the base picture and the picture shifted right, and the down and diagonally shifted pictures always total `2T` together — the invariant behind the wordless proof. With the applet's opening parallelogram those numbers are `19800`, `27000` and `12600`. When the angle at `A` is not acute, the down cut alone covers exactly the octagon's own area.

One faithful quirk: when the angle at `A` is acute the applet switches which cyan pieces it paints, so the down picture paints more than one octagon's worth and the diagonal picture paints less; their sum is still `2T`. This page reproduces that switch rather than pretending all four cuts tile the octagon separately.

## Small changes from the Java applet

The live page embeds the applet at 500 by 450 pixels, while the applet's own parameter table says 400 by 250 is optimal; this SVG uses 400 by 250, and the same formulas scale either way. The applet's palette of red, yellow, blue, orange and cyan becomes the site's five theme colours. Its drag handler sets `A`, `B` and `C` all to the pointer when `J` is dragged, collapsing the parallelogram; here dragging `J` moves the whole shape instead, which is what the page's "vertices are draggable" description promises. The view and name buttons are additions that only hide or show parts of the same drawing.

:::tip
Try dragging `A` until the angle at `A` passes a right angle: watch the cyan pieces jump to the other two corners, then press Reset to bring back the opening picture.
:::
