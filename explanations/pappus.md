---
game: Move points on two straight lines and watch three new crossings stay on a third straight line; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and press the arrow keys (Shift for bigger steps). Press Pappus or Dual to change which names you see, and New configuration to start a fresh picture.
---

Pappus' theorem is a surprise because it uses no lengths or angles at all: wherever you put the six points on two lines, three crossings arrive in a straight line. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Pappus.shtml) still embeds the Java applet this port follows.

## The claim, in the page's own labels

Put `A`, `B`, `C` on one line and `a`, `b`, `c` on another. Then, says the page, these three crossings lie on one line:

> `1 = Bc ∩ bC`
> `2 = Ac ∩ aC`
> `3 = Ab ∩ aB`

Here `Bc` means the straight line through `B` and `c`. The logic test checked that claim on more than 300,000 configurations from a lattice sweep and over 4,000 random pictures, measuring how far point 2 sits from the line through points 3 and 1; the largest error stayed below `1e-8` board units. It also recovered `a`, `b`, `c` by applying the same rule to the triples `{1,2,3}` and `{A,B,C}`, confirming the page's claim that the three triples are interchangeable in the [Pappus configuration](wiki:Pappus%27s_hexagon_theorem).

## Why the crossings line up

The page proves the result with [Menelaus' theorem](wiki:Menelaus%27s_theorem): it multiplies five ratio products around a triangle, every auxiliary ratio cancels, and the remaining product is exactly the condition for three points to be [collinear](wiki:Collinearity). A [projective](wiki:Projective_geometry) proof is shorter: incidence survives any projection, so a convenient picture proves all of them, including the case where a crossing goes to infinity and parallel lines "meet" there.

There is a real exception to the informal wording. If one of the six points sits exactly where the two base lines cross, the two triples share a point and the three crossings no longer agree; the page hedges with "generally speaking" for just this case. The test counts those pictures separately and the page says so here rather than claiming the theorem for them.

## Nine points, nine lines, two sets of names

The picture always has nine marked points (`A B C a b c 1 2 3`) and nine lines (the two base lines, six joins and the line through crossings 3 and 1). Clicking *Dual* does not draw a different figure: it hides the point names and shows the line names, which is how the applet illustrates [duality](wiki:Duality_(mathematics)). The page's dual statement prints `3 = Ab ∩ bA`; `bA` is the same line as `Ab`, so that is a typo for `aB`, as the direct statement and the nine-line figure make clear.

The two neighbouring applets are different problems. PappusDual draws three vertical and three horizontal lines and asks about *concurrent* joins; PappusPyth builds parallelograms on the sides of any triangle to generalise Euclid I.47. Neither is the two-line collinearity theorem shown here.

Two small faithful quirks: the applet calls `B` and `b` "midpoints" but actually puts `B` halfway from `A` to `C` and `b` one third of the way from `a` to `c`; and it has no reset control, so the New configuration button added here restores those same starting spots without changing the chosen view. If you drag `B` while `A` and `C` coincide, this port keeps the last good spot instead of letting the applet's division by zero make the point vanish.

:::tip
Try dragging `C` to the other side of `A` until crossings 1, 2 and 3 slide off the board, then switch to Dual and watch the same nine lines take the point names' place.
:::
