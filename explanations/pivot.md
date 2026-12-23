---
game: Move the six points of a triangle and watch three circles keep meeting in one shared spot; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and use the arrow keys (Shift for bigger steps). Press Mark meeting point to show the shared spot, or New picture for a fresh triangle.
---

Three circles, one for each corner of a triangle, all pass through the same extra point. That is surprising because the points on the sides can be moved almost anywhere. The live [cut-the-knot page](https://www.cut-the-knot.org/proofs/Pivot.shtml) now shows a GeoGebra version instead of the Java applet; an archived 2014 page embeds the original `Pivot.class`, whose six draggable points and construction this port follows. The statement of the theorem on the page is unchanged.

## Three circles from one triangle

Put `D` on side `BC`, `E` on side `AC` and `F` on side `AB`. The page asks for the circle through each corner and the two side points next to it:

> `(A, E, F)`, `(B, D, F)`, `(C, D, E)`

The page says there is "a single circle through these three points". That is true whenever the three points are different and not in a straight line. The logic test checked it on more than 54,000 lattice pictures and thousands of random ones. It also found the honest exception: if you drag a side point onto a corner, only two distinct points remain and no circle is determined. The page does not mention that case, so this port hides the unfinished circle and says what happened.

## The point they all share

The theorem says the three circles meet at one further point `O`. The test computed each circle's centre exactly and measured how far `O` sits from all three circles on the whole lattice sweep, on about 9,000 random pictures and after long sequences of drags. The largest relative error stayed below `1e-7` board units, so the page's claim holds for every ordinary picture tested. Each pair of circles also shares its side point and the very same `O`: for example the circles at `A` and `C` meet at `E` and `O`, just as the page's proof says.

## Why the circles agree

The page proves the result by [converse](wiki:Converse_(logic)) reasoning. It first uses a known theorem about three circles through one point: the lines they give form a triangle whose corners lie on those circles. Running that theorem backwards shows that the circle through `O`, `D` and `F` must also pass through `B`. The angle facts behind it are the [inscribed angle](wiki:Inscribed_angle) rules: points on the same circle see the same chord at the same angle. The result is also known as a case of [Miquel's theorem](wiki:Miquel%27s_theorem).

## The original's small habits

The Java applet has no buttons or sliders: you only drag its six dots. Its side points are kept on their sides; dragging one beyond an endpoint leaves it stuck at the corner, and dragging a corner slides its two side points while keeping their places along the sides. This port keeps both habits. The Mark meeting point and New picture buttons are presentation aids added here; the applet never had them. Its circle for corner `C` lists the two side points in the opposite order, which draws exactly the same circle, so this port keeps that harmless quirk too.

:::tip
Try moving a green side point right up to a blue corner: one circle disappears. Slide it back and press Mark meeting point to watch all three circles agree again.
:::
