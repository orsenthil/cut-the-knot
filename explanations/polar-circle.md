---
game: Move the corners of a triangle and watch three circles change; there is nothing to win or lose.
howToPlay: Drag a coloured corner, or focus it and press the arrow keys (Shift for bigger steps). Slide the bar to resize the green circle and tick Show names to see the point names.
---

One green circle centred at the [orthocenter](wiki:Orthocenter) can turn the circle through the corners into the circle through the feet of the altitudes. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PolarCircle.shtml) still embeds this Java applet, twice, with the panel at 600 by 550 pixels; this page uses the applet's suggested 400 by 300 board with the same relative opening triangle, the same radius scrollbar (20 to 200, starting at 100) and the same Show names box (off by default, because the live page passes no ShowNames parameter). The applet has no reset control; the Reset picture button added here restores its opening triangle and radius while keeping the names choice. The page has no formulas rendered as text, so its claims below come from its words and the applet's bytecode.

## Three equal powers

Drop the altitudes and call their feet `Ha`, `Hb`, `Hc`. The page says the orthocenter `H` has equal [powers](wiki:Power_of_a_point) with respect to the three circles drawn on the sides as diameters, and writes them as

> `HA &times; HHa = HB &times; HHb = HC &times; HHc`.

The logic test measured these products on more than a hundred random obtuse triangles, with a second transcription of the applet's altitude feet and line intersection; they agreed to within a relative error of `1e-7`. This is the [radical center](wiki:Radical_center) property the page names: `H` is the one point with the same power for all three diameter circles.

## The radius of the polar circle

The page defines the polar circle as centred at `H` with radius `R` satisfying `R&sup2; = HA &times; HHa`, and says it exists only for obtuse triangles. Because the power of `H` for a side's diameter circle is exactly `R&sup2;`, the tangent from `H` to that circle has length `R` — which is the applet's way of making the green circle meet each diameter circle at a right angle. The test checked `d&sup2; = R&sup2; + r&sup2;` for all three diameter circles on every sampled obtuse triangle, and found a negative product for random acute triangles, so a real radius is indeed unavailable there. When you make one angle obtuse by dragging, the status line prints the radius to try.

## Inversion swaps the two circles

Set the green radius to the polar radius from the line above. Inverting in the green circle then sends each corner to its own altitude foot: `A` to `Ha`, `B` to `Hb`, `C` to `Hc`. So the red circumcircle through the corners becomes the magenta [nine-point circle](wiki:Nine-point_circle) through the feet, and the magenta circle becomes the red one. The test checked both directions over a hundred obtuse triangles; it also checked the page's note that a circle and its [inverse](wiki:Inversive_geometry) meet only on the green circle, at hundreds of crossing points.

The page says that when the radius makes the two red circles coincide you can see orthogonal circles. That is a second, different radius: `R&sup2;` equal to the power of `H` for the circumcircle, which is twice the polar-radius squared. At that setting the red circle is its own inverse and is orthogonal to the green one; the test found it and confirmed the right angle. The applet's three little "eye" markers light up at the polar radius instead, when the inverse of the red circle has landed on the magenta one and vice versa. A faithful quirk: when both land within three pixels the applet copies each original circle over its inverse, which is why the dashed circles sit exactly on the solid ones at that setting. Another quirk is its bytecode fallback: if the circle being inverted passes within `100` units of `H` in power, the applet draws a tangent line instead of the inverse circle; this page draws that line too.

## Sides as polars

With respect to the polar circle, the [polar](wiki:Pole_and_polar) of `A` is the line through `Ha` at right angles to `HA` — that is the side `BC`. Likewise the polar of `B` is `CA` and the polar of `C` is `AB`. A triangle whose sides are the polars of the opposite corners is called self-conjugate, so the page's closing claim that every obtuse triangle is self-conjugate with respect to its polar circle holds. The test checked the perpendicular foot and the dot-product form `(A &minus; H) &middot; (X &minus; H) = R&sup2;` for all three sides on every sampled obtuse triangle.

:::tip
Drag `C` down towards `AB` until the angle at `C` becomes obtuse, then slide the green radius to the number the status line suggests and watch the dashed circles settle on the solid ones.
:::
