---
game: "This is a picture to explore: a four-sided shape has diagonal lines that cross at right angles, and a circle passes through four points on its sides. There is nothing to win or lose."
howToPlay: Drag the four round points along their lines, or focus one and use the arrow keys. Press Show names or Show statement to see what the picture says, and Reset to start again.
---

Move a corner and the circle moves with it, but the four points never leave the circle. This is a problem from Andreescu and Gelca's *Mathematical Olympiad Challenges*. The original page still embeds Bogomolny's Java applet; this port follows the applet's own calculations, written in JavaScript.

## Four corners on a cross

The crossing point P stays still. A and C slide along the horizontal line through P, while B and D slide along the vertical line through it. That is exactly the applet's rule: each point has one coordinate fixed. So AC and BD are always perpendicular, and A B C D is an [orthodiagonal quadrilateral](wiki:Orthodiagonal_quadrilateral). The letters X, Y, Z, W mark the feet of the perpendiculars from P to the sides AB, BC, CD and DA.

## Doubling the feet gives the reflections

Reflect P in a side and you land twice as far from P as the foot on that side: the new point is `2X − P` for the foot X, and likewise for Y, Z and W. This is a dilation with centre P and coefficient 2. It keeps circles as circles, so it is enough to prove that the four feet lie on one circle. Press Show statement to see the reflected points and their circle (drawn green) next to the feet circle (drawn amber). The old applet drew only the feet circle and coloured it pink with this option; showing both circles is the one visual addition here.

## Why the feet are cyclic

At a foot such as X, both `PX ⟂ AB` and `PW ⟂ AD`, so A, X, P and W lie on a circle with diameter AP. Angles in that circle give `∠WAP = ∠WXP`. The same trick at the other three corners gives `∠PXY = ∠PBY`, `∠YZP = ∠YCP` and `∠PZW = ∠PDW`. In the right-angled triangles APD and BPC, `∠WAP + ∠PDW = 90°` and `∠PBY + ∠YCP = 90°`. Adding them gives `∠WXY + ∠WZY = 180°`: opposite angles of X Y Z W add to a straight angle, so it is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). The logic test checked all four angle equalities and both 90° sums over thousands of convex positions, and checked that W lies on the circle through X, Y, Z (and that the doubled point lies on the doubled circle) to within `10⁻⁸`.

## Not the same as Orthodiagonal 2

The nearby Orthodiagonal 2 applet builds squares on a quadrilateral made from two squares and compares their *areas*; it has a special "GotIt" position. This applet has no area claim and no goal: it keeps P fixed, moves the four corners on crossing lines, and draws the circle through the [reflections](wiki:Reflection_(mathematics)) of P. It has five Show checkboxes instead. One small quirk is kept: the applet's foot routine returns P unchanged when a corner comes within `√0.1` units of P, and in that tiny sliver its circle claim can fail. Outside that sliver the claim holds, even when a corner is dragged past P and the shape is no longer convex.

:::tip
Press Show premise to see the right angles, then use the arrow keys on B to walk it towards P. Watch the circle shrink while the four points stay on it.
:::
