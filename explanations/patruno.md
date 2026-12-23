---
game: Move the three corners of a triangle drawn on a circle and watch a point split the path from A through C to B into two equal parts; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus a point and use the arrow keys (Shift for bigger steps). Tick Show names or Show hint to see more, and press Reset to start over.
---

Here is a surprise from Archimedes' broken chord theorem: drop a perpendicular from the middle of an arc to the longer of two chords, and its foot cuts the two-chord path into two pieces of exactly the same length. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Patruno.shtml) still embeds this Java applet (twice, with the names off in one copy and on in the other), and its text is unchanged from the archived version this port was made from. This page starts with names on, like the second copy.

## What the picture builds

A, B and C sit on a [circumcircle](wiki:Circumcircle). The applet chooses P as the point of the circle that is halfway along the arc from A to B containing C, so it lies on the perpendicular bisector of AB and `PA = PB`. It compares `AC` with `BC`, drops the [perpendicular](wiki:Perpendicular) `PM` to the longer chord, and marks the foot M. When the chords are equally long the applet's strict `AC &gt; BC` test sends the foot to `BC`; either choice gives the same answer.

## The half broken line

With `AC &gt; BC`, M lies on `AC`, and the page's claim is

> `AM = MC + BC`
> equivalently `AM = (AC + BC) / 2`.

The logic test checked this on a lattice of 35³ board positions plus 4,000 random triangles: 41,056 usable configurations, with the largest error under `1e-8` board units. It also checked the mirrored form `BM = MC + AC` when `BC &gt; AC`, that M really lies between the foot's chord endpoints, and that `PM` is perpendicular there. The page's claim holds; the shortest side never gets the foot.

## Patruno's proof

The proof on the page is credited to Gregg Patruno (the applet and page remain Bogomolny's). The angles `PAC` and `PBC` are equal [inscribed angles](wiki:Inscribed_angle) over the chord `PC`. Put F on `AC` with `AF = BC`: triangles `APF` and `BPC` match by side-angle-side [congruence](wiki:Congruence_(geometry)), so `FP = CP`. Then `FPC` is an [isosceles triangle](wiki:Isosceles_triangle), and the altitude `PM` is also its median: `FM = MC`. Adding `AF = BC` gives the theorem. The test measured each of those steps over the same sweep; all held (the angle difference stayed below `3e-8` radians).

## Small faithful details

The applet recomputes the circle from the three current points, so dragging a corner changes the circle too; it does not keep the vertices on their starting circle. Its radius is the average of the three distances from the circumcentre, its arc choice uses a one-unit parallel cut-off, and its perpendicular-foot routine returns P itself when P is within `sqrt(0.1)` of the chord end. That last quirk cannot fire here: P is on the perpendicular bisector of AB, so it is always at least half of AB away from either end. If A and B come within one unit, the original stops drawing this construction, and so does this port. The original has no reset control; the Reset button here restores its opening picture while keeping your checkbox choices.

:::tip
Try moving C until AC and BC swap which is longer, then tick Show hint and watch the dashed proof lines change sides with M.
:::
