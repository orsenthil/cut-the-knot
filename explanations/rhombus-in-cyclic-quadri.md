---
game: Four dots sit on one circle and two lines cross outside it; this is a picture to explore, with nothing to win or lose.
howToPlay: Drag a coloured dot around the circle, or focus it and press the arrow keys (Shift for bigger steps). Tick the two buttons to show the four-sided shape and the names, spin the middle dot to turn everything, and press Reset to start again.
---

This is Problem 86 from R. Honsberger's *Mathematical Morsels*, illustrated by Alexander Bogomolny's Java applet. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RhombusInCyclicQuadri.shtml) still embeds that applet. Drag the four corners and watch the shape the two bisectors cut out; the surprising answer is in the equal lengths, but there is a catch in the applet's own choices.

## Two crossings, two bisectors

Four points on one circle make a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) ABCD. Stretch opposite sides until they meet: AB meets CD at P, and AD meets BC at Q. The green line is the [bisector](wiki:Angle_bisector) of the angle at Q between QA and QB; the orange line is the bisector at P between PB and PC. They cut the four sides at E (on AB), F (on BC), G (on CD) and H (on AD), and they cross each other at S.

## Why the four sides come out equal

Opposite angles of a cyclic quadrilateral add to 180°, so in the usual picture `∠BAD = ∠DCQ`: QC points away from QB along the same straight line. The two triangles AEQ and CGQ then share the angle at Q and have equal angles at A and C, so their third angles match: `∠AEQ = ∠CGQ`. Because those are also the angles at G on the straight line CD, triangle EGP is [isosceles](wiki:Isosceles_triangle) with `EP = GP`. The orange line through P is the [perpendicular bisector](wiki:Perpendicular_bisector) of EG; by the same argument the green line through Q is the perpendicular bisector of FH. Their crossing S is the midpoint of both EG and FH, so EFGH is a [rhombus](wiki:Rhombus).

The logic test swept all 1,820 ordered choices of four corners from a 16-position circle (1,405 give finite P and Q) and built the construction again with the true internal bisectors. Every one had four equal sides: the worst relative difference was 3.4 × 10<sup>−13</sup>. The equal-angles claim above held or became supplementary in every case, never something unrelated.

## Where the page is too strong

The page says EFGH is *always* a rhombus. That is true for internal bisectors, but the applet picks a direction by the sign of a shoelace sum and sometimes rotates the wrong way. In 535 of the 1,405 workable positions one of QE or PF leaves its angle, and the four lengths then differ — a concrete counterexample is corners at 0°, 22.5°, 45° and 90° around the circle. This port keeps the applet's behaviour and says which bisector went astray in the status line; tick Show rhombus to see the difference. The applet also calls itself "Cyclic quadrilateral and incircles" in its about text, a leftover from a sibling applet: it draws no incircles. The Reset button and the dot that turns all four corners are additions for touch and keyboard players.

:::tip
Drag one corner slowly past the spot where the status line stops saying "rhombus", and watch the green or orange bisector flip to the other side of its angle.
:::
