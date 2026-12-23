---
game: Move the three corners of a right triangle and watch the squares and matching pieces rearrange; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys (Shift for bigger steps). Press Show colors or Show hint to change the picture, and Reset to put it back.
---

This is proof 76 of the cut-the-knot [collection of Pythagorean proofs](https://www.cut-the-knot.org/pythagoras/index.shtml#76), listed by Loomis as the 27th geometric proof and sent to him by J. Adams in 1933. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythLoomis27G.shtml) still embeds the Java applet, and its text is the same as the page this port was made from. The picture draws squares on all three sides of a [right triangle](wiki:Right_triangle) and cuts the two smaller squares into pieces that reappear inside the largest square.

## What Loomis noticed

Loomis said this was the only dissection proof in which every line is either parallel or perpendicular to a side of the triangle. The logic test checked all `28` drawn segments on more than 1,200 right triangles of different shapes and positions: each one really is parallel or perpendicular to `AB`, `AC` or `BC`. The page adds that proof #72 does the same with fewer lines; counting the `Draw` calls in the two applets confirms it, 13 lines for #72 against 28 here. The neighbouring PythLoomis25G applet (Versluys, Loomis #25, page proof #72) therefore draws a much leaner figure, and its page says its dissection works for every right triangle; this Adams figure uses 28 lines and, as the next section shows, its coloured packing is exact only in the isosceles case. The dashed [bisector](wiki:Angle_bisector) shown by Show hint is a guide, not one of the proof's cuts: it splits the right angle at C into two equal angles.

## Where the area comes from

The two upper arrangements really fill the [squares](wiki:Square_(geometry)) on the legs: the logic test summed the piece areas on over 1,200 shapes and always got `AC² + BC²` exactly. Since the angle at C is right, that equals `AB²`, the area of the square on the hypotenuse — the [Pythagorean theorem](wiki:Pythagorean_theorem).

> `AC² + BC² = AB²`

One honest correction to the usual reading of the illustration: the coloured packing drawn inside the square on `AB` does *not* tile that square for every right triangle. It is exact for the isosceles right triangle, but for a 30–60–90 triangle the summed piece [areas](wiki:Area) overshoot `AB²` by about six per cent because some pieces overlap and a small sliver is left empty. The logic test asserts this counterexample instead of claiming a general dissection.

## A quirk in the original applet

The applet's own `ComputeC` turns the first ray with the wrong sign. Starting from a 30° angle at A it puts C at a 30° angle too, not a right angle, and the dissection then draws pieces far outside the board; the sibling PythLoomis25G uses the same formula, so this is a shared quirk rather than something unique to Adams' proof. Because the page describes a dissection proof of Pythagoras, this port keeps C on the circle with diameter `AB` so the angle at C stays 90°: dragging A or B rebuilds C at the same angle at A, and dragging C slides it around the circle. The applet's two checkboxes, Show colors and Show hint, keep their original behaviour; Reset is an addition, since the applet had no button.

:::tip
Drag C close to A, then close to B, and watch the two orange triangles swap sizes while the right angle at C never changes.
:::
