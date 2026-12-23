---
game: "Move the three corners of a triangle and watch two special dots: the lines from the middle of one side to them always come out the same length, and there is nothing to win or lose."
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show the equal lines, the right angles and the hint circle.
---

Consider a small theorem. In triangle ABC, let AE and BD be the [altitudes](wiki:Altitude_(triangle)) to sides BC and AC, and let M be the midpoint of AB. Then the two segments from M to the feet are equal: `MD = ME`.

## Two right triangles on one diameter

Because BD is perpendicular to AC, triangle ABD is right-angled at D; because AE is perpendicular to BC, triangle ABE is right-angled at E. By [Thales' theorem](wiki:Thales'_theorem), each right angle sits on the circle with AB as diameter — in fact that circle is the [circumcircle](wiki:Circumcircle) of both right triangles. So all four points A, B, D and E are concyclic, on the one circle with diameter AB.

## The midpoint is the centre

The centre of a circle with diameter AB is its midpoint, so that circle is `C(M, AB/2)` with radius `AM = BM = AB/2`. Both feet lie on it, and that is the whole proof:

> `MD = AB/2 = ME`

The boxes on the page show the marks: *Premises* ticks MA and MB twice (they match) and marks the right angles at D and E, *Statement* ticks MD and ME three times, and *Hint* draws the circle C(M, AB/2).

## When the feet leave the sides

Nothing above needs the triangle to be acute. If ABC is obtuse, a foot falls outside its side but still on the side's line, the angles at D and E are still right angles, and the feet still lie on the circle with diameter AB. If ABC is itself right-angled at C, both feet land on C, and the equality is the familiar [median](wiki:Median_(geometry)) to the hypotenuse: `MC = AB/2`. If it is right-angled at A or at B, one foot lands on that corner instead; the equality held in those cases too.

:::tip
Drag C past AB so the triangle becomes obtuse, with the hint circle and premises ticked: D and E slide outside the sides but stay on the circle. Then drag C until ABC is right-angled at C and watch D and E meet at C.
:::
