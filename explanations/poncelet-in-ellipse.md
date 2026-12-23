---
game: Two ovals sit one inside the other and a ring of straight sides wraps around the inner one; there is nothing to win or lose.
howToPlay: Drag the faint corners to change the outer oval, or the solid dot to start somewhere else. Move the gap slider and press the tangent buttons until the ring closes.
---

Start on the outer oval, draw a line that just touches the inner one, and follow it to the outer oval again. Keep going and the sides may meet back at your starting dot. The astonishing part is that when this happens once, it happens from *every* starting dot.

## Building the traverse

The red [ellipse](wiki:Ellipse) Γ is fixed by the four faint box corners; the blue γ has half-widths `|A| − Λ` and `|B| − Λ`, where `Λ` is the gap slider. From a vertex `p` on Γ the applet finds the [tangent](wiki:Tangent) from `p` to γ on a consistent side, cuts that line with Γ again, and keeps the other crossing as the next vertex. The blue sides in the picture join consecutive vertices; each one just grazes γ.

## The porism

[Poncelet's porism](wiki:Poncelet%27s_porism) says a closed traverse from one point is a closed traverse from any point. The logic test found the closing gaps `Λ ≈ 57.0815` for a triangle and `Λ ≈ 33.5778` for a quadrilateral, then checked 360 starting points at each: all returned to their start after 3 or 4 sides with an error under `1e-6`. At the opening gap `Λ = 40` none of 120 starts closed. For two circles the familiar cases are `R/r = 2` (triangle) and `R/r = √2` (square), also confirmed from 48 starts each.

## The applet's own habits

The foci of Γ satisfy `c² = |A|² − |B|²` and lie on its longer axis. The essay on the [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PonceletInEllipse.shtml) describes both ellipses as defined by foci and an extra point, but the Java code actually derives γ from the gap Λ applied to Γ's bounding box; this port follows the code and still draws the foci. The original scrollbar moved in whole pixels, so exact closure was only approximate; this slider allows hundredths so a closing traverse can be found. Beyond `Λ ≈ 200` γ no longer fits inside Γ and the applet refuses to add tangents. The live page keeps the essay but no longer embeds the Java applet; a second independent transcription of the tangent construction and chain matched this port's core over thousands of random pictures.

:::tip
Try `Λ ≈ 57.08`, press Add 5 tangents, then drag the solid point around Γ: the triangle stays closed. Then nudge the gap a little and watch the last corner miss.
:::
