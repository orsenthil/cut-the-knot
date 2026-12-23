---
game: Two circles grow and shrink in opposite corners of a slanted four-sided shape, and each leaves a yellow dot on the middle line. Make the two yellow dots meet.
howToPlay: Drag the centre of a circle to grow or shrink it, or focus it and press the arrow keys. Drag a corner to reshape the shape, and press Hint once the dots meet.
---

Two circles tuck into opposite corners of a [parallelogram](wiki:Parallelogram). Each crosses the diagonal `AC` twice, and we watch one crossing from each circle. The surprise: the moment those two watched crossings become the same point, the circles are exactly touching — neither overlapping nor apart.

## Two circles in two corners, and their yellow dots

The centre `O` sits on the [angle bisector](wiki:Angle_bisector) at `A`, so it is equally far from the side lines `AB` and `AD`; that shared distance is the radius, and the [circle](wiki:Circle) is inscribed in the angle. `Q` does the same at `C`. Dragging `O` or `Q` along its bisector keeps this true while changing the size — that is all the dragging of a centre does.

Each circle meets the diagonal line twice. One reason: measure distances from `O` to lines through `A`. To a line making angle `&theta;` with the bisector, the distance is `AO&middot;sin(&theta;)`. The sides make angle `A/2` with the bisector, and the diagonal — lying inside the angle — makes a smaller angle, so the diagonal passes strictly closer to `O` than the radius: two crossings. The watched crossing is the one *farther from the corner*, on the centre's side of the chord. That is also the point "closer to the centre than to the corresponding corner": for it, `dist(dot, centre) &lt; dist(dot, corner)`.

## What the starting picture really looks like

At the starting spots the centres are about `60.1` apart while the radii sum to about `123.4`, so the full circles already overlap heavily. What *is* separated at the start is the pair of yellow dots: about `64.9` apart along the diagonal, in fact already crossed past each other — the dot from `A`'s circle sits at about `61%` of the way from `A` to `C`, the other at about `30%`. So to make the dots meet from the opening picture you slightly *shrink* both circles, dragging each centre back toward its corner. The hint becomes available only once the dots are less than one board unit apart.

## Why meeting dots mean touching circles

Suppose the dots coincide at a point `P` on the diagonal. Look at the [homothety](wiki:Homothety) centred at `P` that sends `A` to `C`: its factor is `&minus;PC/PA` (negative for a point between `A` and `C`, so it also reflects in `P`). It sends the line `AB` to the parallel line through `C`, namely `CD`, and the line `AD` likewise to `CB`. So the whole angle at `A` goes to the angle at `C`, the bisector at `A` goes to the bisector at `C`, and the line through `P` and `O` goes to itself — carrying `O` to a point on the `C`-bisector lying on line `PO`. That point is a circle inscribed in the angle at `C` through `P`: the second circle. Hence `Q` lies on line `PO`, the dot `P` is on the line of centres (that line is drawn exactly then), and the two circles share the point `P` with a common [tangent](wiki:Tangent_lines_to_circles) there: they touch, they do not cross. Seen from the other side, circles growing from separate corners first share a contact point only, since a little more shrinking of a crossed pair would keep them crossed.

At that meeting point the tangency is external, `d(OQ) = r<sub>O</sub> + r<sub>Q</sub>`, the homothety at `P` sends `O` to `Q`, and `r<sub>Q</sub>/r<sub>O</sub> = PC/PA`.

## Where can the meeting point be?

Anywhere on the diagonal. Given any interior point `P`, there is a centre on the `A`-bisector at the same distance from `P` as from the side lines (using the nearer of the two such centres, the one between `A` and the side `DB`), and likewise at `C`; by the argument above the circles then touch at `P`. As `P` slides from `A` to `C`, the radii trade places according to `r<sub>Q</sub>/r<sub>O</sub> = PC/PA`: near `A` the first circle is tiny and the second huge, at the midpoint of the diagonal they are equal, and near `C` the reverse. So "the dots can be made to coincide" is not one lucky configuration — it is a whole family, one for every possible meeting point.

:::tip
Try making the dots meet near A instead of in the middle: shrink the first circle almost to its corner and grow the second until its dot travels all the way down the diagonal to join it.
:::
