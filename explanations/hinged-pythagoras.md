---
game: "Two squares are cut into the same four triangles, and two of the pieces swing on hinges. There is nothing to win: the pieces show why the squares always fit."
howToPlay: Drag the round point along the bottom of the left square, or focus it and use the arrow keys. Turn the slider to 90° to see the two squares appear, then press Reset to start again.
---

The two squares start out cut in exactly the same way. Turn the two hinged pieces on the right and the empty space changes from one tilted square into two smaller squares. Nothing is added or taken away, so their areas must match.

## One tilted square on the left

Write the two parts of the bottom edge as `a` and `b`, so the square's side is `a + b`. Each of the four cuts makes a [right triangle](wiki:Right_triangle) with legs `a` and `b`. The space left in the middle is a square whose side is the third side `c`, so its [area](wiki:Area) is `c²`. The big square's area is therefore `c² + 4·(a·b/2)`.

## Turn the hinges to 90°

The right square holds the same four triangles. Two of them stay put; the other two turn around the marked hinges. At `90°` the turning pieces meet the fixed ones and leave a square of side `b` above a square of side `a`. Their areas are `b²` and `a²`. Subtract the same four triangles from both equal squares and you get `c² = a² + b²`, the [Pythagorean theorem](wiki:Pythagorean_theorem). This is a [hinged dissection](wiki:Dissection_puzzle): the pieces never change shape, only position. The logic test checked every whole-pixel hinge position on the applet's canvas, all 96 slider settings, and compared every drawn point with a second reading of the applet's code.

## What the original page claims

Page and applet disagree about the label. The applet's own info string calls this *Proof #36*, but Proof #36 is a different dissection by J. E. Böttcher. The page's Explanation link points to *Proof #9*, which says a rearrangement of rigid pieces makes the [algebra](wiki:Algebra) of Proof #4 unnecessary: Proof #4 computes the same big square as `(a+b)² = 4·(a·b/2) + c²`. This port follows the page. The sibling applets use other dissections: HingedPythagoras3's page points to Proof #2 (two squares and two triangles) and HingedPythagoras2's to Proof #10 (a hinged version of Proof #3). This one is Proof #9's four triangles and one tilted square, with a rotation slider from 0 to 95 degrees; the applet's alignment line appears from 90 degrees on. J. C. Eves, *Pythagoras, his Theorem and some gadgets*, Math. Mag. 27 (1954), 161–167, is the reference the page gives.

:::tip
Set the hinge near one end of the edge: one triangle becomes very thin. The two open squares still add up to the tilted square.
:::
