---
game: Six numbered dots are joined in three pairs, and the three joins always cross at one ringed point.
howToPlay: Drag any dot, or focus it and use the arrow keys. Watch the numbers a, b and c and the meeting point change together. Press Reset to start again.
---

The six dots are not placed freely. They are built from just three numbers, a, b and c, using some very familiar lines &mdash; and however you drag them, the three segments joining the pairs pass through a single point. The ring marks that point.

## Six dots from six lines

Draw the six lines `x = a`, `x = 1/a`, `y = b`, `y = 1/b`, `y = cx` and `y = x/c`. The first four are verticals and horizontals (the dashed drops from dots 1 and 2 are labelled a and 1/a, because the [reciprocal](wiki:Multiplicative_inverse) 1/a sits where dot 2's drop meets the axis), and the last two pass through the origin. The dots are the intersections named in the picture:

> `1: (a, 1/b) &nbsp;&nbsp; 2: (1/a, b) &nbsp;&nbsp; 3: (bc, b) &nbsp;&nbsp; 4: (1/(bc), 1/b) &nbsp;&nbsp; 5: (1/a, c/a) &nbsp;&nbsp; 6: (a, a/c)`

So dot 5 lies on `y = cx`, dot 6 lies on `y = x/c`, and each later dot is made from earlier coordinates: dot 3's x-coordinate is b times c, and dot 4 is as far in the opposite direction in x, and down at height 1/b. This is [analytic geometry](wiki:Analytic_geometry): every fact in the picture is just coordinates obeying equations in a [Cartesian](wiki:Cartesian_coordinate_system) plane.

## The meeting point has a formula

Write `D = a + bc` and guess the meeting point

> `Q = ( (abc + 1)/D , (ab + c)/D )`

Then Q can be written as a weighted average of each pair of endpoints, with weights you can check term by term. On segment 1&ndash;2 it sits the fraction `a/D` of the way from dot 1 to dot 2, and on each of the other two segments it sits the fraction `bc/D` of the way along:

> `Q = (bc/D)&middot;1 + (a/D)&middot;2 = (a/D)&middot;3 + (bc/D)&middot;4 = (a/D)&middot;5 + (bc/D)&middot;6`

For the middle one, for example, the x-coordinate is `(a&middot;bc + bc&middot;(1/(bc)))/D = (abc + 1)/D` and the y-coordinate is `(ab + bc&middot;(1/b))/D = (ab + c)/D`. The other two are the same short calculation. Three lines through one point are [concurrent](wiki:Concurrency_(geometry)), and the formula above is the whole proof in one line.

## Why the segments themselves, here

Dragging keeps a, b and c positive, so D is positive too, and both fractions `a/D` and `bc/D` lie between 0 and 1. A point that is a fraction of the way from one end of a segment to the other lies *on* the segment, not merely on its line &mdash; which is why the ring always sits on all three coloured joins in this picture.

There is one degenerate case to watch for. If a = b = 1, dots 1 and 2 land on top of each other at (1, 1), and Q is that same point; likewise b = c = 1 collapses dots 3 and 4 onto Q, and a = c = 1 collapses dots 5 and 6 onto Q. The segment has shrunk to the meeting point, so the statement survives, but that join is no longer a line.

## Negative numbers need care

For arbitrary non-zero a, b and c the statement survives only in a weaker form. When D &ne; 0, the same Q still lies on all three joining *lines*, but with mixed signs the fractions can fall outside 0 to 1, so Q may lie on the extensions beyond the segments: with a = 2, b = 1, c = &minus;3, Q = (5, 1) sits on all three lines but outside all three segments. And this holds only when D &ne; 0 at all: when a + bc = 0 the three joining lines are parallel, so there is no finite meeting point. Positive a, b and c &mdash; everything this picture lets you drag &mdash; avoid both problems at once.

:::tip
Drag dot 5 up and down its line `y = cx`: that changes c alone, and the ring slides without ever leaving the joins. Then try to force two dots together by making two of the numbers equal to 1.
:::
