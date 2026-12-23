---
game: Six lines run through a triangle, and each choice of three of them meets in a single spot.
howToPlay: Drag a dot, or focus it and use the arrow keys. Press a family button to choose which three lines to follow, or press Reset to start again.
---

Three lines usually miss one another and make a little triangle. That does not happen here: whatever you do to the six dots, every chosen family of three lines still passes through the same point.

## Mirror lines at a corner

At each corner of the triangle there are two lines that are reflections of one another in the [angle bisector](wiki:Angle_bisector). Such a pair is called [isogonal](wiki:Isogonal_conjugate). The applet picks one line with a draggable dot, turns the far side of the corner by the measured angle, and draws the partner through the result. The logic test reads that construction again from the Java bytecode and compares every angle, mirror point and crossing on 400 generated pictures.

## The page's three triples

The old page names six crossing points of the isogonal lines and claims that `PU, QV, RW`, `AP, BQ, CR`, and `AU, BV, CW` are each concurrent. That claim holds: across 400 generated triangles and line choices, all three triples met in one point every time, and the three meeting points are generally different from each other. One sentence on the page says P is the intersection of BV and CV, but those two lines already share V; the three families the applet actually draws are the ones checked here.

## Why Ceva's theorem applies

Let S be where the line from A meets the opposite side BC. Lyness's proportion is `BS/SC = (cot b &minus; cot B)/(cot g &minus; cot C)`, where B and C are the triangle's corner angles and b and g are the angles the two isogonal lines make with the sides. Because the same ratio appears upside down at the next corner, the three ratios cancel. [Ceva's theorem](wiki:Ceva%27s_theorem) then forces the three lines to meet. The test checked the proportion and its product `1` on 300 generated pictures where the reflected line stays inside its corner.

## Equal parts

The page singles out the case where each isogonal pair cuts its corner into equal parts. Press *Trisect angles* to see that case: the three families still meet. Equal parts are a pretty special case, not a requirement. The original applet also pulls the reflected point back by the length of the dragged line, so a very long line can move the drawn point past its corner; the line itself, and the concurrency, do not change.

:::tip
Try dragging one line point far from its corner, then switch families: the meeting point moves, but the three red lines keep meeting in one spot.
:::
