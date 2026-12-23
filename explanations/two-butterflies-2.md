---
game: Two butterflies live on two different circles that meet at A and B, and their sides make dots where they cross the black line.
howToPlay: Drag any point with a mouse or finger, or focus a point and use the arrow keys. Try to land every blue dot on a red dot, or press Match the red butterfly.
---

Here there are two butterflies, not one: a blue four-sided figure on a blue circle and a red one on a red circle. The black line is the line through the two places where the circles meet, and every side of both figures crosses it in a dot. The surprise is that if the blue and red dots can be made to agree on three sides, in the order of the sides, they agree on the fourth side too &mdash; even though the two butterflies live on different circles.

## Two circles that must both pass through A and B

Nathan Bowler observed that the two butterflies in the [butterfly theorem](wiki:Butterfly_theorem) need not live on the same circle, as long as the circles intersect. In this picture that means something precise: both circles pass through the same two points A and B, and the black line is the line AB. The blue point B&amp;prime; (labelled BP) chooses the blue circle as the circle through A, B and B&amp;prime;; the red point B&amp;prime; (BQ) does the same job for red. Dragging A or B rebuilds both circles, so the two circles always meet exactly at A and B. Each butterfly is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), self-crossing like a bow tie. If the red circle no longer passes through A and B, the fourth-dot match below fails, as it should. (The companion page fixes A and B on the [radical axis](wiki:Radical_axis) of the two circles instead, and needs no meeting points at all.)

## Three dots force the fourth

Call the blue dots `p1, p2, p3, p4` where the blue sides meet AB, and the red dots `q1, q2, q3, q4`. The theorem says that if `p1 = q1`, `p2 = q2` and `p3 = q3`, then necessarily `p4 = q4`. Walk from dot to dot instead: starting from any point of the second circle, each next corner is where the line through the previous corner and the next dot meets the circle again &mdash; and the closing side then runs through the fourth dot.

## Not just one match: a porism

This is a [porism](wiki:Porism): if one butterfly runs through four given points of the line AB, there are infinitely many. Hold the four blue dots fixed and start the red chain from many different starting points around the red circle: the chain closes through the fourth dot again and again. One starting point is a coincidence; a whole circle of starting points is a theorem. That is also why the &ldquo;Match the red butterfly&rdquo; button can rebuild the red figure through the blue dots from wherever the red figure happens to be.

## What the orange signal checks

The orange signal is looser than the theorem. It turns the three watchful eyes full and paints the dots orange as soon as the first three *blue* dots each sat within 1.3 pixels of a *different* red dot &mdash; in any order &mdash; and it never checked the fourth dot at all. A red butterfly through dot order 2, 1, 3 can therefore trigger it while the corresponding dots are far apart. Two smaller leftovers stay too: a side almost parallel to AB is treated as parallel, and dragging B&amp;prime; exactly onto the line AB keeps the previous circle.

:::tip
Drag the red B&amp;prime; point far away so the red circle becomes huge, then press Match the red butterfly: the red dots still land exactly on the blue ones.
:::
