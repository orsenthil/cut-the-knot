---
game: "Two squares are joined at one corner, like a hinge: what shape do the four green dots between them make?"
howToPlay: Drag the round dots O, A and P, or pick one and press the arrow keys. Press Reset to start again.
---

Squares `OABC` and `OPQR` can have any sizes and sit at any angle to each other. `M` and `N` are their centres, `K` is the midpoint of `AP` and `L` the midpoint of `CR`. Still, `KMLN` is always a square. This is the [Finsler&ndash;Hadwiger theorem](wiki:Finsler%E2%80%93Hadwiger_theorem).

## One quarter turn

A [rotation](wiki:Rotation_(mathematics)) through 90&deg; about `O` takes `A` to `C` and `R` to `P`, because both pairs are neighbouring sides of a square. So it takes triangle `AOR` onto triangle `COP` (where the original page says "the same is true of triangles" the second time, it means the angles). Therefore `AR = CP`, and the two segments are at right angles.

## Halves of two segments

In triangle `APR`, `K` and `N` are midpoints of two sides, so by the [midpoint theorem](wiki:Midpoint_theorem_(triangle)) `KN` is parallel to `AR` and half as long. In triangle `ACP`, `KM` is likewise half of `CP`. So `KM = KN`, at a right angle. Triangles `CPR` and `ACR` do the same at `L`. Put another way, `KMLN` joins the midpoints of the sides of the quadrilateral `ACRP`, whose diagonals `AR` and `CP` are equal and perpendicular. The side of the square is `CP / 2`, so it shrinks to a point only when `P` lands on `C`.

## Three turns that cancel

Turn by 90&deg; about `M` (taking `A` to `O`), then by 90&deg; about `N` (taking `O` to `P`), then by 180&deg; about `K` (taking `P` back to `A`), the two quarter turns going the same way round. The angles add to 360&deg;, so the three together only slide the plane, and since `A` stays put they do nothing at all. Now follow `M`: the first turn leaves it, the second sends it to a point `M'`, and the half turn must bring it home. So `K` is the midpoint of `MM'`, and `MNK` is half of a square, with its right angle at `K`.

## Relatives of the theorem

Read as a statement about triangle `AOP` with squares on two of its sides, it says that `K` is the centre of a square built on `MN` (one of the two possible ones; `L` is the centre of the other). The page calls this Neuberg's theorem. It also follows in one line from the theorem on directly similar figures: the midpoints of matching corners of `OABC` and `QPOR` are `N`, `K`, `M`, `L`. And moved sideways, `KMLN` is the square of [Th&eacute;bault's theorem](wiki:Th%C3%A9bault%27s_theorem) about squares on the sides of a suitable parallelogram.

One condition the page leaves unsaid: the letters must run round the two squares in opposite directions, as they do here. Letter both the same way round, keep `K` and `L` as the midpoints of `AP` and `CR`, and the four points no longer make a square in general. The original applet let the squares run off its window; here a dot stops before any corner would leave the board.

:::tip
Try to make `KMLN` vanish. Where does `P` have to go, and what happens to the two squares?
:::
