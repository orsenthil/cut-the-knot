---
game: Build two circles that cross, and watch the line through the crossings; there is nothing to win or lose.
howToPlay: Drag A, B or the green radius dot R, or focus one and press the arrow keys (Shift for bigger steps). Tick Show names or Show hint to see more, and press Reset to start again.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Outline/Geometry/PerpBisector.shtml) still embeds the Java applet this port follows. Its prose is a fill-in exercise: the hidden alternatives in the page source begin with the correct words (perpendicular, midpoint, BCD, isosceles, SSS, BC, CE, SAS, BE), which is how the claims below are read. Nothing on the page was found to be false; the two edge cases at the end are behaviours of the applet itself, not of the theorem.

## The two-circle construction

The applet draws `AB`, then two circles of radius `r = |AR|`, one centred at `A` and one at `B`. When `r` is greater than half of `|AB|`, the circles meet at exactly two points `C` and `D`; `E` is the midpoint of `AB`. The page's condition `r &gt; |AB|/2` is sharp: at equality the circles just touch and the applet returns the same point twice, so `C = D = E`. Below it `C` and `D` are not drawn at all.

The logic test checked the construction against a second transcription of the applet's own `Compute` method on 24,624 lattice positions, 5,000 random positions and 12,500 random moves, and checked the two-crossings threshold on 3,000 random pictures. It also verified that `|CD| = 2&times;sqrt(r&sup2; - (|AB|/2)&sup2;)`. This is Apollonius' construction of the [perpendicular bisector](wiki:Perpendicular_bisector), which Euclid reached differently in *Elements* I.10 and I.11.

## Why CD goes through the middle at right angles

Both circles have radius `r`, so `AC = AD = BC = BD = r`. Triangles `ACD` and `BCD` are [congruent](wiki:Congruence_(geometry)) by SSS: they share `CD`. Hence the angles at `C` are equal, and `CD` bisects angle `ACB`. Triangles `ACE` and `BCE` then match by SAS, giving `AE = EB` and two equal angles at `E` that must be right angles. Tick Show hint to see those equal halves and right-angle corners on the picture.

The test measured all of those claims at once over thousands of random positions: `E` is the midpoint, `CD` is perpendicular to `AB`, `C` and `D` are each `r` from both ends, and the angles at `E` are right angles.

## One line, however big the circles

The page says that all choices of the radius give *the same* line. The test swept 500 radii for a fixed `AB`: every crossing lay on the one line through `E` perpendicular to `AB`, and the crossings moved steadily away from `E`. More generally, a point is equally far from `A` and `B` exactly when it lies on that line - the [locus](wiki:Locus_(mathematics)) property the page stresses. The test checked both directions: sample points on the line were equidistant, and points nudged off it were not.

The page adds that the three perpendicular bisectors of a triangle's sides meet at its [circumcenter](wiki:Circumcenter). For more than 900 random triangles the test intersected two independently built bisectors and found a point equally far from all three vertices, lying on the third bisector too.

Two faithful quirks are worth knowing. If `AB` is shorter than one board unit, the applet returns before it builds `E`, the line or the crossings at all; if `A` and `B` differ by at most one unit in both directions, its circle-intersection shortcut returns two copies of `A` instead of real crossings. Both are reproduced here and reported in the status line. The applet has no reset button; the one here restores its opening dots but keeps your checkbox choices.

:::tip
Try moving R until the circles just touch at E, then nudge it a little farther and watch the two crossings separate along the same straight line.
:::
