---
game: Two equal-sided triangles share the top corner A. Slide point D along the base and see whether the line from C to E stays parallel to the left side.
howToPlay: Drag D, or focus it and use the arrow keys. Tick the boxes to show the given facts, the claim, or the hint, then press Check.
---

Slide D from one end of the base to the other and the second triangle swings around like a door on the segment AD. Through all of that, the line joining C to the new corner E never tilts away from the left side AB — it stays exactly parallel to it. Here is why, with one honest exception at the very start of the slide.

## Two equilateral triangles at A

Tick *premises* to shade the given facts. Triangle ABC is [equilateral](wiki:Equilateral_triangle): every side has the same length and every angle is 60°. Point D is somewhere on BC, and ADE is a second equilateral triangle built on AD, with E on the same side of AD as C. That last condition matters: there are two points that would complete an equilateral triangle on AD, one on each side of the segment, and only the one on C's side keeps the conclusion true. The claim to prove is `CE ∥ AB`.

## Turn the whole picture by 60°

The neat move is to stop thinking of ADE as a separate construction and instead [rotate](wiki:Rotation_(geometry)) the figure about A by 60°, in the direction that carries B onto C (and AB onto AC). Watch what lands where:

> `B ↦ C`, &nbsp;`C ↦ C′`, &nbsp;`D ↦ D′` on the segment CC′.

Because D started on BC, its image D′ lies on the image of BC, which is the segment from C (= B′) to C′. Also `AD′ = AD` (a rotation keeps lengths) and the angle `DAD′` is 60°, so triangle ADD′ is equilateral — which means `D′ = E`. Rotating AD by 60° is the only way to build the second equilateral triangle on the C side of AD, so the rotated copy and the built triangle are the same thing. Tick *hint* to see C′ and the renamed points: C is really B′, and E is really D′.

## Why CE is parallel to AB

Now the conclusion falls out. Segment CC′ is the rotated image of BC, turned by 60°. The line AB is also obtained from BC by a turn of the same size in the opposite sense (line BC runs east–west; AB leans 60° from horizontal), so `CC′ ∥ AB`, and `CC′ = BC`. But E lies on CC′ — indeed `E` sits the same fraction `t` of the way from C to C′ that D sits from B to C — so the line CE *is* the line CC′, and therefore `CE ∥ AB`. Tick *statement* to compare the two dashed lines directly. The matching angles say the same thing: the angle at C between CA and CE is 60°, exactly the angle at A between AB and AC, and equal corresponding angles are what “[parallel](wiki:Parallel_(geometry))” means. As a bonus, the rotation gives the length for free: `CE = t · BC`, so CE grows in step with BD.

## The one position where CE vanishes

This holds only when there is a line CE at all. Slide D all the way to B and E lands exactly on C, so C and E coincide and “the line through C and E” is undefined — the picture shows a warning there instead of a dashed line. For every other position of D on BC the claim is genuine, including the far end D = C, where E becomes C′ itself. The same argument also works if D is allowed anywhere on the whole line through B and C, not just between them; on this page D is kept between B and C, which is where the statement is usually made.

:::tip
Try the far end first: at D = C, triangle ADE is AC C′, and the dashed line C C′ is visibly parallel to AB. Then slide D slowly back toward B and watch CE shrink to a point.
:::
