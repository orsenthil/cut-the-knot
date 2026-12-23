---
game: Move the dots of a triangle and watch two small circles squeeze against its sides. There is nothing to win or lose; this is a picture to explore.
howToPlay: Drag A, B, C or M, or focus a dot and use the arrow keys. Tick the boxes to show the circles, the line through P and Q, or the names; press Reset to start over.
---

Take any triangle, choose a point M on its bottom side and draw the line from A to M. Two circles can squeeze into the two angles at M so that each touches the bottom side, the line AM and the big circle through A, B and C. Something odd happens: the centres of those two circles and the centre of the triangle's own inscribed circle always fall on one straight line.

## The picture and its three centres

The big circle through the corners is the [circumcircle](wiki:Circumcircle). The dot I is the centre of the circle that touches all three sides, called the [incenter](wiki:Incenter). The line from a corner to the opposite side is a [cevian](wiki:Cevian); here it is AM. The green circle sits in the angle AMB, and the purple one sits in the angle AMC. Each is centred on the bisector of its angle, so it is the same distance from both sides of that angle.

## How the circles are found

If the half-angle of an angle at M is `theta`, a centre at distance `t` along its bisector gives a circle of radius `t·sin(theta)`. Asking that this circle touch the circumcircle from inside gives a quadratic in `t`: `cos²(theta)·t² + 2·b·t + (|M − O|² − R²) = 0`, where `O` and `R` are the centre and radius of the circumcircle and `b = (M − O)·u + R·sin(theta)` for the bisector direction `u`. The applet takes the root with the plus sign, exactly as the core does. A second transcription of the applet's own `GetTouchyCircle` bytecode agrees on over a thousand layouts; the test also checks that both circles really touch the cevian, the base and the circumcircle.

## What the page got right

Write `2·theta` for the angle AMC. The page says the line through the two centres passes through I, and that I splits the segment in the ratio `tan²(theta) : 1`. Both are true: in the test the area of triangle IPQ, scaled by `PQ²`, stays below `10⁻⁸`, and `IQ/IP` matches `tan²(theta)` on every layout measured. The result is a special case of Sawayama's lemma and a converse of Pappus' theorem; this page simply measures it instead of proving it.

## What the page got wrong

The 1938 statement ends with `rho1 + rho2 = r²·sec²(theta)`, and the page itself reports a 1940 correction to `r·sec²(theta)`, where `r` is the inradius. The first cannot be right: its units are length squared, not length. The corrected version fails too for the circles the applet actually draws. In the opening picture `rhoP + rhoQ` is about `118.9` while `r·sec²(theta)` is about `278.4`. The equality does hold in the symmetric case where AM is the axis of the triangle (both half-angles are 45 degrees), which is probably how the formula got printed. Move the handles and watch: the collinearity and the ratio survive every change, while the sum of the two radii does not obey that formula. A later variant has the two circles touching the circumcircle from outside and uses an excenter; the applet here draws only the inside version.

:::tip
Tick "Show line" and drag M along the bottom side: the green line through P and Q keeps passing through the yellow dot I, even as M goes past the middle of the side.
:::
