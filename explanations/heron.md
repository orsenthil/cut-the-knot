---
game: Two points A and B sit above a straight line, and C slides along it. Find where C makes the path A-C-B as short as possible.
howToPlay: Drag A, B or C, or focus a dot and use the arrow keys. The dashed lines are the mirror pictures of A and B; when C reaches their crossing point, the path is shortest.
---

Two points A and B sit on the same side of a straight line `l`. Which point M on `l` makes `AM + MB` smallest? [Heron of Alexandria](wiki:Heron_of_Alexandria) answered this two thousand years ago for a ray of light: light takes the shortest path, and at the mirror it bounces off with equal angles. Here you slide C along the line and watch the answer appear.

## The mirror trick

Reflect B in the line. Its mirror image B' is placed so that the line is the perpendicular bisector of `BB'`, and every point M of the line is as far from B as from B':

> `MB = MB'`

So `AM + MB = AM + MB'`, and by the [triangle inequality](wiki:Triangle_inequality) `AM + MB' &ge; AB'`, with equality exactly when M lies on the straight segment `AB'`. The best M is therefore the crossing K of `AB'` with `BA'`: slide C to K and both dashed lines become straight, A-C-B' in one and B-C-A' in the other.

The page says equality is reached &ldquo;only when M lies on AB'&rdquo;. For a point on the same line but beyond A or beyond B' the path is strictly longer, so the sentence is true only because `AB'` means the segment. The logic test tries 432 layouts and points all along the line to confirm exactly that.

## Why the two angles match

The two straight lines `AB'` and `BA'` have opposite slopes: reflecting one in the vertical line through K gives the other. So KA and KB lean off the line `l` by the same angle on opposite sides, and their angles with the perpendicular are equal too. That is the law of reflection: the [angle of incidence](wiki:Angle_of_incidence) equals the angle of reflection. The test checks it at every crossing of a grid of A and B positions.

## Where the shortest point is

Write `A = (a, h<sub>A</sub>)` and `B = (b, h<sub>B</sub>)`, with the line at height `L`. Let `d<sub>A</sub> = L &minus; h<sub>A</sub>` and `d<sub>B</sub> = L &minus; h<sub>B</sub>` be the heights above the line. Dropping perpendiculars from A and B onto the line gives two right triangles that share the angle at K, so they are similar and

> `K.x = (a&middot;d<sub>B</sub> + b&middot;d<sub>A</sub>) / (d<sub>A</sub> + d<sub>B</sub>)`

a weighted average that leans towards the lower point. If A and B are equally high it is halfway between their feet; if A almost touches the line it is right under B. The applet does not use this formula: it reflects both points and crosses the two lines with `GeoSDoub.Intersect`. The test writes those applet methods out a second time and compares them with the formula over a grid, so the two agree to rounding error.

## The Japanese variant on the page

The page also gives a sangaku version: P moves on `AB = k`, C stands `c` above A and D stands `d` below B, and `CP + PD` is to be smallest. Reflect D to D' above the line: the best P is where `CD'` crosses AB, and similar triangles give

> `p = kc / (c + d)`

The test checks this in 1100 layouts: the reflected crossing is exactly `kc/(c+d)`, and a brute-force scan by quarter units agrees that it is the minimum. The page's history (Heron's *Catoptrica*, an 1830 sangaku tablet) cannot be checked by a computer and is taken as it stands. Its remark that the [ellipse](wiki:Ellipse) is an application can be: at every point of an ellipse the tangent splits the two focus directions equally, so a ray from one focus reflects to the other, and the test confirms it at 720 points.

## What the applet does, and what the test checks

The applet starts A and B at random heights above the line and C at a random spot on it, folds A or B back above the line when you drag them below, glues C to the line, and opens its &ldquo;eyes&rdquo; when C is less than one unit from K. The port keeps all of that: the test checks the opening, the fold, the projection onto the line, and the threshold (a distance of exactly 1 does not count). It also checks `MB = MB'` and `AM + MB = AM + MB'` for every point M of the line, that K really minimises the path, and that no point of the line beats `AB'`. The live cut-the-knot page now shows still pictures instead of the Java applet; this port follows the applet itself (`Heron.zip`) and an archived 2007 copy of the page.

:::tip
Set A and B at almost the same height and slide C: K stays halfway between their feet. Lower A until it nearly touches the line and K jumps under B. Then park C on K and watch the two angles at C.
:::
