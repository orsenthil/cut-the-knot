---
game: "This is a picture to explore, not a game to win: can you spot which six dots always sit on one circle?"
howToPlay: Drag a corner of the triangle, or drag its inside to slide it (arrow keys work too). Tick the boxes to show names, circles, lines and a hint.
---

Take a triangle ABC and its [incircle](wiki:Incircle_and_excircles), with centre I, touching BC, CA and AB at D, E and F. Draw the line through A parallel to BC; let it meet DF at Y and DE at Z, and let E′ and F′ be the midpoints of DZ and DY. Then A, E, F, I, E′ and F′ all lie on one circle. This was Problem 10710 of the *American Mathematical Monthly* (1999), proposed by Bogdan Suceava.

## Four equal lengths

Since YZ is parallel to BC, the angle EZA equals the angle EDC. The two [tangents](wiki:Tangent_lines_to_circles) CD and CE from C are equal, so the angle EDC equals the angle DEC, which is the vertical angle of AEZ. So triangle AEZ is isosceles and `AE = AZ`. In the same way `AF = AY`. And AE = AF, being the two tangents from A:

> `AY = AZ = AE = AF = (AB + AC − BC) / 2`

## Two right angles and an orthocentre

A is the midpoint of YZ and E is as far from A as Y and Z are, so by [Thales' theorem](wiki:Thales%27s_theorem) the angle YEZ is a right angle; so is YFZ. Hence YE and ZF are heights of triangle DYZ, and they meet at its [orthocentre](wiki:Altitude_(triangle)) Hₐ. The third height, DHₐ, is perpendicular to YZ and therefore to BC. The radius ID is perpendicular to BC too, so D, I and Hₐ are in line.

The cut-the-knot page then says that the right angle DEHₐ, with D and E on the incircle, must stand on a diameter, which puts Hₐ on that circle. A right angle at E alone does not do that: every point of the line EY makes one. The missing words are that the line EHₐ meets the incircle again at the point opposite D, which lies on the line DI; Hₐ is on both lines, so it is that point. The conclusion stands: `DI = IHₐ`.

## A nine-point circle in disguise

E and F are feet of heights of DYZ, and A is the midpoint of its side YZ. The circle through them is therefore the [nine-point circle](wiki:Nine-point_circle) of DYZ. It also passes through the other two midpoints, E′ and F′, and through the midpoint of DHₐ, which is I. Because the angle AEI is a right angle, AI is a diameter of this circle.

Triangle DYZ is always acute, whatever ABC looks like: its angles at D, Y and Z are 90° less half of the angles A, B and C. So Hₐ always lies inside it.

## Are there always six points?

Not six different ones. The page does not mention it, but when `AB = BC` the foot E lands on the midpoint E′, and when `AC = BC` F lands on F′. In an equilateral triangle both happen, and the “six points” are only four places. The circle is still there.

## What the checks found

The logic test works the applet's method a second way and compares the two on more than 55,000 triangles. The six points, the four equal lengths, the equal angles, the right angles, `DI = IHₐ` and the nine-point circle all hold to rounding. The applet gives up on a point when two lines that should cross give a very small number in its arithmetic, so in very thin triangles some of the figure is missing; this page keeps that and says what is missing. It leaves out the construction when a side or height is under one unit, and, unlike the applet, keeps the corners on the board.

:::tip
Tick “Statement 1” and make the three sides look equal. Watch E slide onto E′ and F onto F′.
:::
