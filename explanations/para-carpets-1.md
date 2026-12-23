---
game: Move a point inside a slanted four-sided shape and watch the red pieces and the blue pieces stay equal in total size; there is nothing to win.
howToPlay: Drag A, B, C, D or M, or focus a point and use the arrow keys (Shift for bigger steps). Tick names or hint to see more, and press Reset to start again.
---

This is "Triangle Areas in a Parallelogram II", a generalization of a problem printed in *Mathematical Visitor* more than a hundred years ago. The [original page](https://www.cut-the-knot.org/Outline/Geometry/ParaCarpets1.shtml) really does embed `ParaCarpets1` as a Java applet (450&times;400, with only two checkboxes); this port redraws the same 400&times;300 board as SVG. The test below checks the page's claims rather than just repeating them.

## From a diagonal to anywhere inside

The old question puts a point on a diagonal and draws lines to the opposite corners. Then the four [triangles](wiki:Triangle) fall into two pairs of *equivalent* triangles, meaning equal in [area](wiki:Area), not the same shape. On diagonal `AC` we get `Area(AMB) = Area(AMD)` and `Area(BMC) = Area(CMD)`; on diagonal `BD` the pairings are `AMB = BMC` and `AMD = CMD`. Floor van Lamoen noticed that `M` need not be on a diagonal at all: for every point inside, it is the two *sums* of opposite triangles that are equal. The test checked both diagonal pairings at 76 points for each of four shapes and confirmed the sums at 576 interior points.

## Why the two sums are equal

Triangles `AMB` and `CMD` stand on equal bases, because `AB = CD`. The applet drops perpendiculars from `M` to those two sides at `E` and `F`; when `M` is inside, the two heights add to the fixed distance between the sides, `ME + MF = EF`. Therefore

> `Area(AMB) + Area(CMD) = AB&middot;ME/2 + CD&middot;MF/2`
> `= AB&middot;(ME + MF)/2 = AB&middot;EF/2 = Area(ABCD)/2.`

The other two triangles fill the remaining half, so `Area(BMC) + Area(AMD) = Area(ABCD)/2` too. Those three equalities are exactly the three multiple-choice blanks on the live page; the correct choices are `CD`, `EF` and `Area(ABCD)/2`. The logic test verified all of them to within `1e-8` board units. The words matter: if `M` is dragged outside the strip between the two sides, `ME + MF` is no longer `EF` and the half-area claim stops holding; the status line says so.

## Matt Henderson's four pieces

The page gives a shorter proof: the two lines through `M` parallel to the sides cut the [parallelogram](wiki:Parallelogram) into four smaller parallelograms, and the diagonal from `M` to each outer corner splits its little parallelogram into two equal halves. Writing `M = A + u(B-A) + v(D-A)`, the four areas are `uv`, `(1-u)v`, `(1-u)(1-v)` and `u(1-v)` fractions of the whole. Their halves pair up to give the two equal sums above. The test checked all four cuts at 196 positions of `M` and checked that the four pieces tile the whole shape.

ParaCarpets1 differs from its sibling ParaCarpets: that applet puts `M` at a random spot on a diagonal and drops feet from two corners to that diagonal, while this one fixes `M` 40% of the way from `B` to `D` and drops the two heights to the sides `AB` and `CD`. One faithful quirk: the pink "hint" is inherited from the earlier applet. It marks the altitude feet `E` and `F` and one end of each base; it does not draw Matt Henderson's four-parallelogram grid. This port keeps the applet's hint and explains the grid here. Another quirk is that dragging a corner sometimes hides the shading: the original decides to hide it from where the pointer is, not from where `M` is. The Reset button is added here; the applet had only the two checkboxes.

:::tip
Try dragging `M` slowly along a diagonal and back off it: watch the status change from four equal triangles to two equal sums. Then tick "Show hint" and compare the pink heights with the height of the whole shape.
:::
