---
game: Turn shapes around points and watch where they go; there is nothing to win or lose.
howToPlay: Press Add shape, then drag the blue circles, a whole shape, or the point on a dial (or pick one with Tab and press the arrow keys).
---

A [rotation](wiki:Rotation_(mathematics)) is fixed by two things: a centre O and an angle α. Here you can chain up to twenty of them and ask what they add up to.

## One turn

On the screen a point P goes to `P′ = O + (x cos α − y sin α, x sin α + y cos α)`, where `(x, y) = P − O`. The y axis points down, so a positive angle turns clockwise. P′ is exactly as far from O as P is, and the clockwise turn from OP to OP′ is α, give or take whole turns. (The ordinary angle POP′, which never exceeds 180°, is therefore 360° − α when α lies between 180° and 360°, and there is no angle at all when P is O.) A turn through 0° or 360° moves nothing.

A rotation is an [isometry](wiki:Isometry): distances and angles stay the same, parallel lines stay parallel, and a polygon read clockwise is still read clockwise. A turn of 90° is a quarter-turn. A turn of 180° is a half-turn, also called a [reflection in the point](wiki:Point_reflection) O, because `P′ = 2O − P`.

## What stays put

Unless the turn is a whole number of full turns, only one point stays where it was: O, a [fixed point](wiki:Fixed_point_(mathematics)). Every circle centred at O lands on itself.

The original page also says that, apart from the trivial case, rotations have no fixed lines. That is not quite right. A half-turn sends every line through O onto itself: the points swap sides, but the line stays. For every other nontrivial angle the claim is true, because the line's direction changes.

## One turn after another

Do rotation 1, then 2, and so on. The angles simply add. If the total is not a multiple of 360°, the whole chain equals *one* rotation by the total, about some new centre. If it is a multiple of 360°, no shape ends up tilted, and the chain is a [translation](wiki:Translation_(geometry)) (a slide, possibly by nothing at all). Two half-turns, for instance, slide everything by twice the step from the first centre to the second. The status line under the picture tells you which case you are in.

Order usually matters: rotations are not [commutative](wiki:Commutative_property). Two nontrivial rotations give the same result in either order only when they share a centre.

## From the applet to this page

As in Bogomolny's Java applet, each dial's angle is rounded to whole degrees and each centre is cut to whole pixels before the turning is done, a new dial starts at 30°, and the picture starts with no shape. The dials sat in a column on top of the applet's picture, where the higher numbers ran off the top; here they have their own row. Dragged points stop at the edge of the picture, a finger gets a little extra reach, a Reset button was added, and lowering the number of rotations removes every dropped one (the applet left stray points behind if the number fell by more than one at once). The address of the original page now shows a different, newer diagram.

:::tip
Add a shape, choose 2 rotations, and turn the dials to 90° and −90°. The last copy is only slid. Now drag centre 2 onto centre 1: what happens to the slide?
:::
