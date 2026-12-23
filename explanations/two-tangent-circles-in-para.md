---
game: "This is a picture, not a game: two circles tuck into opposite corners of a slanted four-sided shape and touch each other on the middle line."
howToPlay: Drag the middle point O to grow or shrink one circle, or focus it and press the arrow keys. Drag a corner to reshape the shape.
---

Tuck a [circle](wiki:Circle) into one corner of a [parallelogram](wiki:Parallelogram) so it touches both sides meeting there, and tuck another into the opposite corner. The two circles turn out to touch each other exactly on the diagonal joining those corners. Slide the first centre along its dashed line and the touch point travels along the diagonal while the circles trade sizes &mdash; but the dashed line joining the centres keeps the same length and the same slant.

## Circles tucked into opposite corners

A circle tucked into the angle at `A` has its centre `O` on the [angle bisector](wiki:Angle_bisector) at `A`, the line that makes equal angles with the two sides. Every point of that bisector is equally far from the two side lines, and that shared distance is the radius: if the angle at `A` is `&theta;`, the radius is `AO&middot;sin(&theta;/2)`. The centre `Q` of the second circle does the same job at `C`. Opposite angles of a parallelogram are equal, and the two bisectors are parallel lines.

The diagonal `AC` lies inside the angle at `A`, so it makes a smaller angle with the bisector than either side does. It therefore passes closer to `O` than the radius, and cuts the first circle twice. The touch point `T` in the picture is the second of those crossings, the one farther from `A`. The point `Q` is where the line through `O` and `T` meets the bisector at `C`, and the second circle has radius equal to its distance from the side lines at `C`.

## Why the circles touch at T

Take any point `T` between `A` and `C` on the diagonal, and look at the [homothety](wiki:Homothety) centred at `T` that sends `A` to `C`. Its factor is `&minus;TC/TA`: a stretch by that amount, with a half-turn. It sends the line `AB` to the parallel line through `C`, which is `CD`, and the line `AD` likewise to `CB`. So the whole angle at `A` goes to the angle at `C`, the bisector at `A` goes to the bisector at `C`, and the line through `T` and `O` goes to itself. The first circle therefore lands exactly on a circle inscribed in the angle at `C` and passing through `T` &mdash; the second circle, with centre `Q` on the line `TO`.

Both circles pass through `T`, and the homothety centred at `T` sends the [tangent](wiki:Tangent_lines_to_circles) to the first circle at `T` to a line through `T` parallel to it &mdash; the same line. So the circles share a tangent at `T`: they touch there and do not cross. With `T` between `A` and `C` the touch is external, `OQ = r<sub>O</sub> + r<sub>Q</sub>`, and the radii are in the ratio `r<sub>Q</sub>/r<sub>O</sub> = TC/TA`: at the midpoint of the diagonal the two radii are equal.

## Why the centre line keeps its length and slant

Write `p = AO` and `q = CQ`. The radii are `p&middot;sin(&theta;/2)` and `q&middot;sin(&theta;/2)`, so the ratio of radii is `q/p`. Writing `&lambda; = AT/AC` for the fraction of the diagonal travelled from `A` to `T`, the ratio `r<sub>Q</sub>/r<sub>O</sub> = TC/TA = (1&minus;&lambda;)/&lambda;` gives `p/&lambda; = q/(1&minus;&lambda;)`. Call that common value `k`; then `p` and `q` are `k&lambda;` and `k(1&minus;&lambda;)`, and `p + q = k` whatever `T` may be.

It remains to see that `k` depends only on the parallelogram, not on where `T` sits. Put `A` at the origin with the `x`-axis along the bisector at `A`, and write `C = (S, Y)` &mdash; both fixed once the parallelogram is fixed. Then `O = (p, 0)` and `T = (&lambda;S, &lambda;Y)`, and the statement that `T` lies on the first circle, `OT = p&middot;sin(&theta;/2)`, is the [law of cosines](wiki:Law_of_cosines) in triangle `AOT` written out as `&lambda;&sup2;&middot;AC&sup2; &minus; 2p&lambda;S + p&sup2;&middot;cos&sup2;(&theta;/2) = 0`. Dividing by `&lambda;&sup2;` and using `k = p/&lambda;` removes `&lambda;` completely: `AC&sup2; &minus; 2kS + k&sup2;&middot;cos&sup2;(&theta;/2) = 0`. This one equation fixes `k` for the parallelogram alone (for side lengths `a = AB` and `b = AD` its relevant root is `k = ((a+b) &minus; 2&radic;(ab)&middot;sin(&theta;/2)) / cos(&theta;/2)`). Finally, the vector from `O` to `Q` is `(S &minus; (p+q), Y) = (S &minus; k, Y)`: no trace of `T` remains, so the line of centres keeps its direction and its length as `O` slides. Reshaping the parallelogram changes `S`, `Y` and `k`, and with them the centre line.

## Where T can travel, and a rhombus

Every interior point of the diagonal can be the touch point: near `A` the first circle shrinks towards its corner while the second is large, at the midpoint they are equal, and near `C` the roles swap. This holds only while `T` stays between `A` and `C`; drag `O` a long way past the point where its bisector meets the side `DB` and `T` slides past `C`, where the circles touch internally instead, one inside the other. In a rhombus the diagonal bisects both corner angles, so the diagonal, the two bisectors and the line of centres are all the same line, with `O`, `T` and `Q` strung along it; the lengths above still hold, with the centre line lying on the diagonal itself.

:::tip
Try this: drag O slowly from A towards the far side. Watch the two circles trade sizes as T travels along the diagonal, while the dashed line between the centres slides along without turning or stretching. Then reshape the parallelogram and see the dashed line settle at a new slant and length.
:::
