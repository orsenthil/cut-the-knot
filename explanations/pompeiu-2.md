---
game: Move the point P around an equilateral triangle and watch the three distances to its corners turn into a triangle; there is nothing to win or lose.
howToPlay: Drag P, or focus it and use the arrow keys (Shift for bigger steps). Press the triangle, propeller and hint buttons to show different parts of the picture.
---

A point and an equilateral triangle give three distances. Surprisingly, those three lengths are always the sides of a triangle — unless the point sits on the triangle's [circumcircle](wiki:Circumscribed_circle), where the triangle collapses to a straight line. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pompeiu2.shtml) still embeds the Java applet this port follows. Its sibling applet Pompeiu proves the same theorem by a 60° rotation and also covers van Schooten's theorem; this one uses parallels and the asymmetric propeller instead.

## Two triangles made by parallel lines

Keep the [equilateral triangle](wiki:Equilateral_triangle) ABC fixed and draw through P a line parallel to each side. The first three crossings on BC, CA and AB are A', B', C'; taking the parallels the other way gives A'', B'', C''. A'CB'P is an isosceles [trapezoid](wiki:Trapezoid), so `A'B' = PC`; the same argument gives `B'C' = PA` and `C'A' = PB`. That is Pompeiu's triangle: its sides are exactly the three distances PA, PB and PC. The logic test checked all three equalities on 5,000 random positions; the largest error was below `1e-8` board units.

## One turn, and a propeller

The two triangles are congruent. Better still, a 60° turn about P carries A', B', C' onto A'', B'', C'': each of PA'A'', PB'B'', PC'C'' is equilateral. The checked turn matched all six vertices to `1e-7`. Press Propeller to see the six extra segments. Their midpoints At, Bt, Ct are the midpoints of PA, PB and PC, so AtBtCt is ABC shrunk by [homothety](wiki:Homothetic_transformation) with centre P and coefficient 1/2 — the pair of triangles is the Asymmetric Propeller. The five display buttons change only what is drawn; the applet has just one draggable point, P.

## When the triangle goes flat

On the circumcircle the longest of PA, PB, PC equals the sum of the other two — the equilateral case of [Ptolemy's theorem](wiki:Ptolemy%27s_theorem), also known as van Schooten's theorem. Away from the circle the [triangle inequality](wiki:Triangle_inequality) is strict. The test swept 21,261 positions on the board and 4,000 points on the circle: the excess never rose above `1e-8`, and every circle point was flat to `1e-8`. Hubert Shutrick's short proof for P inside ABC uses `PA &lt; BC &lt; PB + PC` when PA is the longest; the test confirmed that chain for every sampled interior point. Two faithful quirks: the applet's checkbox really is spelled "properller", and its "hint" draws the six grey segments while hiding the parallel guides.

## An angle identity with a boundary

The page quotes Shutrick's identity `∠B'A'C' = ∠BPC − 60°` without saying where P must be. It is true for every point inside ABC, and the same goes for the other two corners: a barycentric sweep of more than 600 interior points made all three identities agree to `1e-8` radians. It is not true everywhere. Put P two radii to the right of A: then `∠BPC ≈ 38.2°` but `∠B'A'C' ≈ 21.8°`, which is `60° − ∠BPC`, not `∠BPC − 60°`. The maths section therefore states the identity for interior points and the test asserts the outside failure rather than copying the page's unrestricted wording. Reset and "Put P on the circle" are additions: the original applet has neither, so Reset restores the opening picture while keeping your button choices, and the circle button reaches the flat case in one press.

:::tip
Tick Hint lines, press "Put P on the circle" and then drag P a hair inward: watch the flat line open into Pompeiu's triangle.
:::
