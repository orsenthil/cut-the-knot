---
game: Six points sit on a circle, and the three places where opposite sides of the hexagon meet always line up; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and use the arrow keys (Shift for bigger steps). Tick the two boxes, press Permute for a new hexagon order, or press Reset to put the sides back in their starting order.
---

A hexagon drawn inside a circle looks ordinary until you extend its opposite sides: three crossings appear, and they always fall on one line. That is [Pascal's theorem](wiki:Pascal%27s_theorem), and it works for every [conic](wiki:Conic_section), not just circles. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pascal.shtml) now shows a GeoGebra picture instead of the Java applet; an archived 2006 snapshot of that same page still embeds `Pascal.class`, and that is the applet this port follows. The assignment's other page, on [homogeneous coordinates](https://www.cut-the-knot.org/pythagoras/Chasles/Pascal.shtml), has no applet today either.

## The claim, checked over every hexagon order

Join the points as `A-B-C-D-E-F`. The three crossings are

> `J = AB ∩ DE`
> `K = EF ∩ BC`
> `L = CD ∩ FA`

The page says J, K and L are [collinear](wiki:Collinearity). The logic test measured the normalised area of triangle JKL for all `6! = 720` orders of these six points (largest value below `1e-9`) and for more than 3,900 random circles and shuffles (below `1e-8`). It also stretched and projected the circle into a general conic with a non-degenerate projective map: the crossings stayed collinear. The theorem really is projective, as the page says.

There is one honest exception. If two opposite sides are parallel, their crossing is a point at infinity, so the applet's `GeoSDoub.Intersect` returns `NaN` for it. This port hides that crossing instead of drawing a point off the board, and the status line says what happened, exactly as the page warns that the Euclidean proof "will have to be modified" in that case.

## Why the three crossings line up

The circle page proves the result with [Menelaus' theorem](wiki:Menelaus%27_theorem) on one triangle and three transversals: multiplying its three identities cancels every auxiliary ratio using the intersecting-chords theorem, leaving the Menelaus condition for J, K and L. The homogeneous-coordinates page gives a shorter algebraic proof. Choose `A=(1,0,0)`, `C=(0,1,0)` and `E=(0,0,1)`; substituting them into `ax²+by²+cz²+fxy+gxz+hyz=0` forces `a=b=c=0`, so after dividing by `xyz` the conic is `f/x+g/y+h/z=0`. The three crossing coordinates form a matrix whose rows, after dividing its columns by `x₁`, `y₂` and `z₃`, satisfy `f·row1+g·row2+h·row3=0`. A matrix with a dependent row has zero determinant, so the crossings are collinear. The test checked that determinant on 3,000 random conics.

## What the applet actually does

The six points are created at angles 0, 1.2, 2.5, 3.1, 4.9 and 5.5 radians, so their order around the circle (`A D B F C E`) is not the hexagon's side order (`A B C D E F`). The hexagon crosses itself, and that is intentional: Pascal's theorem holds for any order. `Permute` applies a Fisher&ndash;Yates [permutation](wiki:Permutation) to the side order; `Reset` only restores `A B C D E F` and leaves the dragged points where they are. The circle is fixed through the starting A, C and E, and a dragged point is radially projected back onto it. If you drag onto the circle's exact centre the applet would divide by zero; this port keeps the last good spot instead.

The page also says the six points give "60 quadrilaterals". That is a slip: there are `C(6,4) = 15` quadrilaterals. The number 60 belongs to the hexagons: `(6−1)!/2 = 60` distinct ways to cycle through six labelled points, ignoring direction and starting point, and the test counted exactly 60. [Brianchon's theorem](wiki:Brianchon%27s_theorem) is the dual statement. Two small presentation choices differ from the Java: the board uses the applet's advertised 500-by-450 embedding rather than its 400-by-250 "optimal" parameter text, and point names stay visible (the page set `ShowNames=0`) so keyboard players can tell the handles apart.

:::tip
Tick "The line of colinearity", then press Permute several times: the blue line jumps to a new position, but it always passes through all three crossings.
:::
