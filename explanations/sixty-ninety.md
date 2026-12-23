---
game: "This is a picture to explore, not a game to win: a triangle with a wide corner at the top, and two purple lines meeting at a dot on its bottom side."
howToPlay: Drag the two big dots, or focus one and use the arrow keys. Tick the boxes to see the names, the equal angles and the answer.
---

The problem behind the picture, from the Leningrad olympiads: in triangle ABC the [angle bisectors](wiki:Bisection) AF, BG and CH are drawn, and the angle at A is 120°. Prove that the angle GFH is right. In the picture AF is drawn in ink, BG and CH are dotted, and FG and FH are thick purple.

## Why 60° is the key

Extend BA beyond A to X. Since angle BAC is 120°, angle CAX is 60°, and angle CAF is also 60°, half of 120°. So AC halves the [exterior angle](wiki:Internal_and_external_angles) at A of the smaller triangle ABF. "Show premise" marks the three equal 60° angles with three arcs each, and the whole angles at B and C with one and two arcs.

## An excircle does the rest

In triangle ABF, the exterior bisector at A and the interior bisector at B meet at an [excentre](wiki:Incircle_and_excircles), the centre of a circle touching the three side lines from outside. That meeting point is G, because it lies on both AC and BG. The exterior bisector at F passes through the same excentre, so FG halves angle AFC. In the same way, using triangle ACF, FH halves angle AFB. Angles AFB and AFC add up to 180°, so their halves add up to

> ∠GFH = ½∠AFC + ½∠AFB = 90°.

The logic test confirmed each step of this argument numerically for many triangles with a 120° angle, and the result itself. The page does not claim a converse, but on random triangles the test also found that angle GFH is less than 90° when angle A is less than 120° and more than 90° when it is larger.

## How the applet draws it

The applet does not measure A and hope for 120°. You move A and F, and it draws the lines AB and AC at 60° to AF. It then puts G on AC where the bisector of angle AFC crosses it, and H on AB likewise. So the two purple lines are bisectors by construction; the surprise is that the dotted lines BG and CH then halve the angles at B and C.

This works only while F stays close enough to the point under A: the sideways distance must be less than the height of A divided by `√3`. Beyond that, one of B or C lands on the far side of A. The angle at A is then 60°, AF halves its exterior angle, and G, F and H fall on one straight line, so there is no right angle. BG and CH are still bisectors of the triangle's angles. The original applet drew its corner mark even then; this version draws it only when the angle really is 90°.

## About this version

The cut-the-knot page now shows a different, GeoGebra figure; an archived copy from 2010 still embeds the Java applet, which is ported here. Its two copies differ only in whether names start switched on; here they start off. The Reset button is new. The book the page cites, Fomin and Kirichenko's *Leningrad Mathematical Olympiads 1987–1991*, was not checked.

:::tip
Slide F slowly to one side and watch B or C race away along the base line. What happens to the purple lines at the moment it comes back from the other side?
:::
