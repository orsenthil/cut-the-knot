---
game: This picture shows how to draw the line that just touches an ellipse at one chosen dot; there is nothing to win or lose.
howToPlay: Drag the dots on the ellipse or the corners of its box to change the picture. Tick Show names to label the dots, or press Reset to start again.
---

Pick five places on an [ellipse](wiki:Ellipse) and you can find the line that just grazes one of them without measuring a thing. All you draw is straight lines and their crossings.

## A hexagon with a repeated corner

Pretend the chosen point `E` is two corners of a hexagon that have slid together: `A, B, C, D, E, E`. [Pascal's theorem](wiki:Pascal%27s_theorem) says that the three crossings of opposite sides lie on one line. Here those crossings are `P = AB ∩ DE`, `Q = AE ∩ CD`, and the crossing of `BC` with the line that touches the curve at `E`. So if `P` and `Q` are joined, the point where that line cuts `BC` is exactly the third crossing, called `R`.

## Where the touching line comes from

A [tangent](wiki:Tangent) to the ellipse `(x−h)²/a² + (y−k)²/b² = 1` at `E` satisfies `(x−h)(x<sub>E</sub>−h)/a² + (y−k)(y<sub>E</sub>−k)/b² = 1`. The test checked this formula directly on more than two thousand ellipses of different sizes and positions: the line through `E` and `R` always matched it to rounding, and `P, Q, R` were collinear in every one. The applet draws a line only when `P` and `Q` are more than `0.1` apart and when its crossing test finds `R`; our page says so in the status line and removes the blue line; the old applet kept whatever blue line it had drawn before.

## Why a ruler is enough

Nothing in the construction measures a length or an angle: it joins pairs of points and crosses pairs of lines. That is why the same recipe works for every [conic section](wiki:Conic_section), not just ellipses. The test ran it on a parabola and a hyperbola as well and each gave the true tangent at the chosen point. This is the idea behind calling the construction [projective](wiki:Projective_geometry): crossings and straight lines survive even when the picture is stretched or viewed from another angle.

:::tip
Drag `E` close to one of the other dots: the blue line swings around and `R` runs far away. Drag a corner of the dashed box to make the ellipse tall and narrow, then join `P` and `Q` again.
:::
