---
game: "This is a moving picture, not a game: six dots sit on a ring, and three meeting points always stay on one straight line."
howToPlay: Drag a dot to move it, or drag the middle to slide the whole ring; arrow keys work too. Pick circle 0, 1 or 2, and tick the boxes to show names and angles.
---

Move the six points around the circle: three crossings, one from each pair of opposite sides, stubbornly stay on a single straight line. Jan van Yzeren's proof explains why using nothing but angles in circles.

## Six points, three crossings

Number the points `A0 … A5` around a [circle](wiki:Circle). Extend each pair of opposite sides until the two lines meet:

> `P0 = A0A1 ∩ A3A4`, `P1 = A1A2 ∩ A4A5`, `P2 = A2A3 ∩ A5A0`.

[Pascal's theorem](wiki:Pascal%27s_theorem) says `P0`, `P1` and `P2` are [collinear](wiki:Collinearity). If a pair of opposite sides is parallel its crossing is a [point at infinity](wiki:Point_at_infinity); when all three pairs are parallel (a parahexagon) all three points sit on the [line at infinity](wiki:Line_at_infinity).

## Chasing equal angles

The proof adds the circle through `A1`, `A4` and `P1`. It meets two sides again at `B0` and `B1`. Because an [inscribed angle](wiki:Inscribed_angle) depends only on the arc it stands on, five angles in a row come out equal or supplementary (adding to `180°`):

> `∠B0B1A4 = ∠B0P1A4 = ∠B0A1A4 = ∠A4A5P2 = ∠A0A3A4`.

The applet draws a second chain of the same kind with larger angle marks. Pick circle 0, 1 or 2 to walk through the three cases, and tick "Angles" to see the marks.

## Two triangles, one line

The equal angles make the sides of triangle `A0A3P2` parallel to the sides of `B0B1P1`, so the two triangles are [similar](wiki:Similarity_(geometry)). Matching corners line up at `P0`: the triangles are perspective from that point. Three pairs of parallel sides meeting at one perspective centre force `P0`, `P1` and `P2` onto one line — the Pascal line drawn in red. That is the whole proof.

## What the checks found

The logic test builds a second, independent copy of the applet's geometry straight from its bytecode and compares both over 1440 ordered hexagons plus thousands of random ones. It confirms Pascal collinearity, the points at infinity, the parahexagon and every added circle. Two things on the original page are overstated, and the test asserts what is actually true:

First, the page calls the second family of angles "complementary". The angles that really occur are *supplementary*: they add to `180°`, not `90°`.

Second, the page says the two angle sequences are *always* equal (or supplementary) and the two triangles *always* have parallel sides. In the applet's own arithmetic this holds in every well-formed picture, but not quite always: the applet chooses the second crossing of a circle and a side with a one-pixel distance test, and when the two crossings nearly coincide it can hand back the vertex we already know. Then a `B` point collapses onto a vertex and the equal angles and parallel sides break. The triangles are still perspective at `P(k)` even in those rare cases. This port keeps that faithful behaviour; the logic test asserts the equal-angle and parallel-side claims on every well-formed picture and counts the few near-tangent exceptions instead of hiding them.

:::tip
Try making two opposite sides almost parallel: one crossing races off towards infinity while the other two keep the red Pascal line steady.
:::
