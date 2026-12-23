---
game: Move the corners of a triangle and watch the circles and touching lines that come with it.
howToPlay: Drag A, B or C, or focus a corner and press the arrow keys. Tick Show names to label the points, or press Reset to begin again.
---

Three circles sit outside a triangle, one in each corner region. Draw one more tangent to each pair of them and a second triangle appears. A problem from 1896 asks what its incircle has in common with the circle through the three outer centres.

## The circles outside the triangle

The circle inside the triangle is the [incircle](wiki:Incircle); each circle outside it is an [excircle](wiki:Excircle). The applet finds each centre from angle bisectors and averages its distances to the three side lines to get the radius. If the side lengths are `a`, `b`, `c`, the [circumcircle](wiki:Circumcircle) has radius `R` and the identity `r<sub>a</sub> + r<sub>b</sub> + r<sub>c</sub> = 4R + r` holds; the logic test confirms it on every triangle it draws.

## The fourth tangent

Two circles have four common [tangents](wiki:Tangent). Two of the ones between excircles are sides of the original triangle, so the extra one is called the fourth tangent. The applet takes the external tangent on the side opposite to the triangle's order of A, B, C; the other three lines it could have taken are just the sides. Intersecting the three chosen lines gives A′, B′ and C′. The faint short segments show where those lines cross the old side lines, exactly as the applet does.

## The centre and the radius

The sangaku says that the incenter of A′B′C′ is the circumcenter of the three excentres, and that its radius is `r' = 2R + r = (r + r<sub>a</sub> + r<sub>b</sub> + r<sub>c</sub>)/2`. The test checks hundreds of triangles and confirms both equalities when ABC is acute. The page does not mention that for an obtuse triangle the same circle, of radius `2R + r` about the excentres' circumcenter, is an *excircle* of A′B′C′, not its incircle: the new incenter is somewhere else and its radius is smaller. At the equilateral starting shape the three excircles are equal, the applet's tangent calculation divides by zero, and there is no fourth tangent at all. A right triangle makes two of the lines parallel in the applet's arithmetic.

:::tip
Make the triangle acute and watch the two highlighted circles merge. Then pull one corner until an angle turns obtuse and see the green circle become an excircle of A′B′C′.
:::
