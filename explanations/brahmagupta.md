---
game: Four points sit on a circle and make a four-sided shape whose two corner-to-corner lines cross at right angles; there is nothing to win, only a surprising line to watch.
howToPlay: Drag the blue point A or the green point D around the circle, or focus either one and use the arrow keys. Watch the green line, then press Reset to start again.
---

Move the two points around the circle and the green line keeps doing the same thing. That is a theorem from the seventh-century mathematician Brahmagupta, and it is also the key to his formula for the area of a four-sided shape drawn inside a circle.

## Four corners on a circle

Only A and D can be moved. B is D reflected across the upright line through the centre, and C is A reflected across the flat line through the centre, so all four stay on the circle. That makes a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). The line A&ndash;C is upright and the line B&ndash;D is flat, so they meet at a right angle at T. These are its diagonals.

## Why the green line meets the far side square-on

Q is halfway along B&ndash;C, and the green line runs from T through Q until it meets A&ndash;D at E. Put T at the centre of your axes and call the four pieces of the diagonals `p`, `q`, `m`, `n`. Because T is inside the circle, `pq = mn`. The slope of T&ndash;Q is `-q/m` and the slope of A&ndash;D is `p/n`; their product is `-1`, so the two lines are [perpendicular](wiki:Perpendicular). This is [Brahmagupta's theorem](wiki:Brahmagupta%27s_theorem): the line from the crossing of perpendicular diagonals to the middle of one side is perpendicular to the opposite side. The logic test checked it for more than a thousand pairs of dragged points.

## The area formula

A related [cut-the-knot article](https://www.cut-the-knot.org/Generalization/Brahmagupta.shtml) states the formula. Write the four side lengths as `a`, `b`, `c`, `d` and half the perimeter as `s = (a+b+c+d)/2`. Brahmagupta's formula says the [area](wiki:Area) is `S = sqrt((s-a)(s-b)(s-c)(s-d))`. The readout shows this beside the area measured from the picture, and the logic test checked that they agree whenever the four corners go around the circle in order. Let one side shrink to zero and the same formula becomes [Heron's formula](wiki:Heron%27s_formula) for a triangle. If you drag the corners into a crossed shape, the outline is no longer a quadrilateral and the two areas differ; drag back to see the theorem again.

## Not just one line

The same argument works starting from any of the four sides, so all four middle-of-a-side lines pass through T at right angles to the opposite sides. A related [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Brahmagupta2.shtml) notes an even wider version: when the diagonals are *not* perpendicular, the four lines still meet at one point, though not at T. This applet keeps the diagonals perpendicular, and the logic test checked all four lines in every configuration it tried.

:::tip
Try moving A close to the left edge of the circle, then D close to A. The shape gets thin, but the green line still meets the far side at a right angle.
:::
