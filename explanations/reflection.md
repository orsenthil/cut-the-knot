---
game: "This is a drawing toy: make shapes and watch their mirror images in the lines, with nothing to win or lose."
howToPlay: Press Add polygon, then drag a blue corner or a mirror line. Change the two numbers for more mirrors or corners; you can also focus any dot and move it with the arrow keys.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Reflection.shtml) still embeds Alexander Bogomolny's Java applet. It draws a polygon and then, one mirror line at a time, draws the image of the image. The sections below say what is always true about those pictures — and one sentence on the page that is not.

## What a mirror line does

For a point P and a line L, the [reflection](wiki:Reflection_(mathematics)) P' sits on the other side of L, on the line through P perpendicular to L, the same distance away. If M is where that perpendicular meets L, then M is the midpoint of PP'. Because the applet's own method rotates P about a point of L by twice the angle to a second point of L, the test checked the simpler rule `P' = 2M - P` against it on 166,296 triples of grid points: the biggest difference was well under a millionth of a board unit.

A point on L stays where it is, and points off L move. Reflecting twice undoes the first reflection: `S_L(S_L(P)) = P`, or `S_L² = I`. Given a point and its image, the mirror line is forced: it is the [perpendicular bisector](wiki:Perpendicular_bisector) of the segment joining them, and no other line works.

## What stays the same, and what flips

Reflection is an [isometry](wiki:Isometry): distances, angles and parallel lines keep their measurements. The test swept every polygon size from 3 to 20 and compared every edge length and every corner angle before and after three reflections; all agreed to less than 1e-6. Reflection reverses [orientation](wiki:Orientation_(mathematics)), though: walking clockwise around a polygon walks counterclockwise around its image. That is why the green copy looks flipped even though every measurement in it is unchanged.

Every point of the mirror line is fixed, and every line perpendicular to it is fixed as a whole (its points trade places). To draw the image of a polygon you only need its corners: the applet reflects one vertex at a time and joins them again, exactly as this page does.

## Two mirrors in a row

Two parallel mirrors produce a slide: the image moves perpendicular to the lines by twice the gap between them, in the direction set by which reflection comes first. Two mirrors that cross at O produce a turn about O through twice the angle between them, again with the direction set by the order. The test checked both claims over several slopes, gaps and angles; the biggest error was below 1e-6.

The page then says `S_L S_M = -S_M S_L`. That is **not true in general**. For mirrors through one point at angles α and β, the two orders give rotations through `2(β-α)` and `2(α-β)`; negating one makes them agree only when `4(α-β)` is an odd multiple of π, that is when the mirrors meet at 45° modulo 90°. A 30° pair (and a full 576-pair sweep) gives a direct counterexample, so the test asserts the 45° condition instead of the page's blanket claim.

## Inside this page

The applet offers 1 to 20 mirror lines and 3 to 20 corners for the next polygon. It starts with one mirror and no shapes; Add places a polygon centred at two thirds across, one quarter down, with radius 30 board units. Changing the number of mirrors re-runs its Reset, which clears the list first when there is exactly one mirror and the target is also one — a harmless leftover from the original code that this port keeps. Dragging an end dot turns a line, while dragging its yellow middle dot slides it; those are the applet's two drag modes. Clicking the board (here, Straighten mirrors) stretches every line to the border, and the drag-controls box hides or shows the dots.

The applet calls its random choices with `Math.random`; here a seeded generator supplies the same ranges so the opening picture and the tests repeat. Its about-box still says "Shapes of Constant Width", a leftover from a sibling applet: the page and the code both describe reflection in a line, so that label is ignored. There is no win or loss — the picture counts as explored after the first change.

:::tip
Add a triangle, then add a mirror line and drag a corner: watch the green copy turn the opposite way. Set the mirrors to two crossing lines and see the whole shape spin around the crossing.
:::
