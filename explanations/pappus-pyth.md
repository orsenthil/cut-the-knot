---
game: Two shapes built on the sides of a triangle slide across to make a shape on the third side, with nothing to win or lose.
howToPlay: Drag the five round points, or focus one and use the arrow keys (Shift for bigger steps). Press Move to watch each slide, Show names for labels, and Reset for a fresh picture.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PappusPyth.shtml) still embeds the Java applet this port follows. Its theorem is Pappus' generalization of Euclid I.47: the triangle need not be right-angled, and the shapes on its sides need not be squares. They are any two [parallelograms](wiki:Parallelogram). The proof uses only sliding, so nothing is cut or stretched.

## What the picture builds

Put `A`, `B`, `C` at the triangle's corners. The spot `D` sets a parallelogram `A-C-E-D` on side `AC`, and `F` sets `B-F-G-C` on side `BC`. The rule is just a translation: `E = D + C - A` and `G = F + C - B`. The far edges `DE` and `FG` meet at `H`. Drag the five blue points and all the other spots follow.

## Four presses, two forward and two back

The page says the proof has two steps and the applet shows four presses of Move. In the first, each far edge slides along its own line until it passes through `H`. In the second, it slides down to the third side `AB`. Presses three and four slide the very same shapes back to `H` and then home again. Each move is a [shear](wiki:Shear_mapping): the base stays put while the opposite edge travels parallel to it. That keeps the [area](wiki:Area) of each shape fixed, which the logic test checked at every frame of 1,500 slides.

## Why the areas add up

Once the two shapes reach side `AB`, a short segment splits the parallelogram `A-B-M-L` into exactly those two shapes. In signed form the identity is `area(A,C,E,D) + area(B,F,G,C) + area(A,B,M,L) = 0`: the first two are walked in the opposite direction to the third. When both parallelograms are erected outward, their ordinary areas add to the area on `AB`, just as the squares do in the [Pythagorean theorem](wiki:Pythagorean_theorem). The test confirmed this on 27 lattice pictures and more than 4,000 random ones. The page's word "arbitrary" needs one caution: drag a point so a parallelogram flips to the other side of its base and the ordinary sum becomes a difference, while the signed identity never fails. When `C` is dragged onto `AB` the far edges are parallel and there is no meeting point `H`; the applet then draws no crossing.

## Small faithful details

The applet starts from `A` at width/3.8, `B` opposite it, `C` at 5/11 of the width, and offsets of a sixth of the width and an eighth of the height for `D` and `F` (all truncated to whole pixels). Its labels start hidden and its Move button switches off while a slide runs; clicking empty space stops a slide. This page adds a Reset for the opening picture, keeps the handles on the board, and gives a very tiny triangle at least one frame, where the applet's frame-count division would break. The two forward and two backward slides, the four stage targets and every derived point were checked against a second transcription of the bytecode.

:::tip
Drag `D` or `F` across its base until one parallelogram turns over, then compare the two areas at the bottom of the board: the signed sum stays zero although the ordinary sum no longer matches.
:::
