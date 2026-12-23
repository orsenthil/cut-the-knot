---
game: Two circles cross, and two dashed circles move as you drag the dots &mdash; there is nothing to win, the goal is to make the dashed circles land on top of each other.
howToPlay: Drag X, Y, P or R, or focus a dot and use the arrow keys. In Move points mode P and R slide along their circles; in Adjust circles mode the circles follow them.
---

Two circles cross at `X` and `Y`. This is problem 1 from the 2009 USA Mathematical Olympiad: let `C(E)` be the circle through `X`, `Y` and `R` (so `E` is its centre), let `C(F)` be the circle through `X`, `Y` and `P`, let the line through `P` and `E` meet `C(F)` again at `Q`, and let the line through `R` and `F` meet `C(E)` again at `S`. *If `P`, `Q`, `R` and `S` lie on a circle, prove that the centre of that circle lies on line `XY`.* On this page the two dashed circles are the circles through `PRQ` and `PRS`: hunting for the moment they coincide is hunting for the hypothesis of the problem. There is nothing to win &mdash; the picture is yours to take apart.

## What the moving points do

Both centres `E` and `F` are the same distance from `X` as from `Y`, so both lie on the [perpendicular bisector](wiki:Perpendicular_bisector) of `XY`: line `EF` is always perpendicular to line `XY`, however you drag things. The segment `PQ` is a [chord](wiki:Chord_(geometry)) of `C(F)` and `RS` is a chord of `C(E)`. In *Move points* mode `P` slides round the fixed circle `C(F)` and `R` round the fixed `C(E)`; in *Adjust circles* mode the circles follow `P` and `R` instead. `X` and `Y` reshape both circles in either mode. When two named points are brought within 2 units of each other, or when three points meant to define a circle become collinear, nothing is drawn except the dots: there is no circle to draw.

## When the dashed circles coincide

Call the centres of the dashed circles `O<sub>1</sub>` and `O<sub>2</sub>`, and their radii `r<sub>1</sub>` and `r<sub>2</sub>`. If the centres are exactly the same point `O`, the radii are equal too, because both dashed circles pass through `P` and each radius is just `OP`. So the two dashed circles are then *the same circle*: `S` lies on the `PRQ` circle and `Q` lies on the `PRS` circle, which is exactly saying that `P`, `Q`, `R`, `S` are concyclic with centre `O`. The other way round is just as direct: if the four points lie on a circle with centre `O`, then both dashed centres are `O`. Coincidence and concyclicity are the same event.

One qualification matters on a screen. Coincidence is declared here when the centres are within `0.6` drawing units, and that is a tolerance, not exact geometry. It is still honest, with room to spare: both dashed circles pass through `P`, so `|r<sub>1</sub> &minus; r<sub>2</sub>|` is at most the distance between the centres, and `S` is then within twice that distance of the `PRQ` circle &mdash; within `1.2` units for a declared coincidence. Treat a near-coincidence as *nearly* concyclic, and exact coincidence as the case of the theorem. The degenerate cases are excluded along the way: if a line is tangent then `Q = P` or `S = R`, and if `P`, `R`, `Q` (or `P`, `R`, `S`) are collinear there is no circumcircle at all.

## Two altitudes

Now suppose the coincidence is exact, with common centre `O`, and that `E`, `F` and `O` form a genuine triangle. The segment `PQ` is a common chord of `C(F)` and of the dashed circle `C(O)`, so the line joining their centres, `FO`, is perpendicular to `PQ`. Likewise `RS` is a common chord of `C(E)` and `C(O)`, so `RS` is perpendicular to `EO`. But the line `PQ` is the line through `E` perpendicular to `FO`, and the line `RS` is the line through `F` perpendicular to `EO`: in triangle `EFO` these are two [altitudes](wiki:Altitude_(triangle)). Where they meet, at `H`, is the [orthocenter](wiki:Orthocenter) of triangle `EFO`, so the third altitude says `OH` is perpendicular to `EF` too. Tick *Show hint* after a coincidence and the triangle `EFO`, the point `H` and the right angles at the feet on `PQ`, `RS` and `EF` are drawn; before a coincidence the hint instead links the two dashed centres, the gap you are trying to close.

## The radical centre finishes it

For a point `T` and a circle with centre `C` and radius `r`, the [power](wiki:Power_of_a_point) of `T` is `|TC|&sup2; &minus; r&sup2;`. Line `RS` joins the two common points of `C(E)` and `C(O)`, so it is their [radical axis](wiki:Radical_axis): every point on it has the same power in both circles. Line `EP` (the line `PQ`) is likewise the radical axis of `C(F)` and `C(O)`. Their meeting point `H` therefore has the same power in all three circles, so `H` lies on the radical axis of `C(E)` and `C(F)` &mdash; and since those two circles meet at `X` and `Y`, that axis is line `XY`. Finally, `XY` is perpendicular to `EF` and `OH` is perpendicular to `EF`, and only one line through `H` is perpendicular to `EF`: that line is `XY`, and `O` is on it, as required.

The argument as drawn needs its non-degenerate case: `E`, `F`, `O` not collinear (otherwise the two altitudes would be parallel and `H` would not be in the picture) and the chords `PQ`, `RS` genuine, as in the last section. In every exact coincidence with a genuine triangle `EFO` the centre really does land on `XY` &mdash; drag to a coincidence and check where the green centre dot sits.

:::tip
First make the dashed circles coincide in Move points mode, then switch to Adjust circles and drag `X` a little: watch the coincidence break, and watch line `EF` stay perpendicular to `XY` throughout. Can you find a second coincidence with `P` low on its circle?
:::
