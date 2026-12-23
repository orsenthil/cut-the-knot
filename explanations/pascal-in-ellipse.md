---
game: Move six dots on an oval and watch the three places where opposite sides cross stay on one straight line; there is nothing to win or lose.
howToPlay: Drag a dot along the oval, or drag a corner of the faint box to change its shape. You can also focus a dot and use the arrow keys; press Check the theorem to test what you see.
---

Six dots slide around an oval, the lines between them tilt this way and that, and yet three far-apart crossings keep lining up. That is [Pascal's theorem](wiki:Pascal%27s_theorem), which Bogomolny says the young Pascal found at sixteen. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PascalInEllipse.shtml) now shows a GeoGebra picture instead of the Java applet; the archived 2014 page embedded `PascalInEllipse` at 450 by 400 pixels, and this port follows that applet's rules and starting dots.

## The three crossings

Put `A`, `B`, `C`, `D`, `E`, `F` in order around the [ellipse](wiki:Ellipse). They form a [hexagon](wiki:Hexagon); the applet draws not only its six sides but each side extended across the board. Pair up opposite sides and mark where they meet:

> `P = AB ∩ DE`
> `Q = FA ∩ CD`
> `R = EF ∩ BC`

Pascal's claim is that `P`, `Q` and `R` fall on one line, the blue line drawn here through `P` and `Q`. The logic test checked all 924 ways of choosing six dots from a twelve-angle lattice and more than 3,800 random ellipses: the distance from `R` to line `PQ`, divided by the picture's size, never exceeded `1e-8`. It also verified the page's claim that the theorem is [projective](wiki:Projective_geometry): 600 random projective maps of a circle kept the crossings collinear.

## Why the shape of the oval is irrelevant

For a circle the result can be proved with angles, and an ellipse is a circle pulled out along one axis. Such an [affine stretch](wiki:Affine_transformation) keeps straight lines straight and keeps track of where they meet, so the three crossings still line up. Projective maps go further: they can send a crossing far away, where two opposite sides become parallel. The theorem remains true for every proper [conic](wiki:Conic_section), as the page says — the test confirmed it for a [hyperbola](wiki:Hyperbola) and a [parabola](wiki:Parabola) too. Dual to this picture is [Brianchon's theorem](wiki:Brianchon%27s_theorem) about six lines that touch a conic.

## The applet's own small habits

Dragging a corner of the faint box mirrors the other three corners about the fixed centre and slides all six dots back onto the new ellipse. A corner drag is ignored within ten pixels of that centre, and the "Show names" checkbox starts unchecked. The applet draws its blue line only when `P` and `Q` are more than `0.1` units apart; otherwise the old line stays on screen, a quirk this port keeps. Its line-intersection routine also declares a crossing invalid when the determinant is under one pixel-unit, so some near-parallel pictures hide a crossing even though the exact geometry still puts the three on one line; the test counts those cases separately. Dragging a dot exactly onto the centre would make the original divide by zero, so this port places it at the ellipse's right end instead.

:::tip
Try dragging one dot close to its neighbour and watch its crossing rush off the board, then press Check the theorem to bring the three crossings back onto one line in the status text.
:::
