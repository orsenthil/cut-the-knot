---
game: Drag the corners of a triangle and watch one circle follow its nine special points.
howToPlay: Drag a blue corner with a mouse or finger, or focus one and use the arrow keys. Tick altitudes, bisectors or hint to reveal proof lines, tick names to label the points, and press Reset to start again.
---

Move one corner of the triangle and the small blue circle moves with it. Nine different-looking points — side midpoints, altitude feet and midpoints between the corners and the orthocenter — always sit on that one circle. This page is the applet's elementary proof, credited on cut-the-knot.org to Vladimir Nikolin, a school teacher from Serbia.

## The exact claim

The live cut-the-knot page [Nine Point Circle: an Elementary Proof](https://www.cut-the-knot.org/Curriculum/Geometry/NinePointCircleSimple.shtml) says: <q>In any triangle, the orthocenter and the circumcenter are collinear with center N of circle that passes through the midpoints of the sides, the feet of the altitudes, and the midpoints of the segments joining the orthocenter with the vertices. The radius of the circle is half the circumradius. In addition, HN = NO.</q> Here H is the [orthocenter](wiki:Orthocenter), O the [circumcenter](wiki:Circumcenter), and N the centre of the [nine-point circle](wiki:Nine-point_circle). The logic test confirms every part of that sentence: all nine marked points lie on the drawn circle, `r = R/2` for the circumradius R, and N is the midpoint of HO, so H, N and O lie on the [Euler line](wiki:Euler_line) with `HN = NO`.

## Antipodes make parallelograms

Let D, E and F be the points opposite A, B and C on the circumcircle, so `AD`, `BE` and `CF` are diameters. Measuring from O, the orthocenter is `H = A + B + C` and `D = -A`, so `H + D = B + C`: the diagonals HD and BC bisect each other at the midpoint of BC, giving a [parallelogram](wiki:Parallelogram). The same with `F = -C` gives `H + F = A + B`, so the midpoint of AB is also the midpoint of HF. Now S<sub>c</sub> (halfway from C to H) and M<sub>c</sub> (halfway from A to B) are midpoints of two sides of the triangle HCF, so S<sub>c</sub>M<sub>c</sub> is a [midline](wiki:Midsegment_(geometry)): parallel to the diameter CF and as long as the radius. N is the midpoint of HO, so in triangle HOF the segment NM<sub>c</sub> is another midline, of length `OF/2 = R/2`. That brings the side midpoint, altitude foot and H-midpoint onto one circle.

The page's proof text has three letter slips. It says HD passes through M<sub>c</sub> (it passes through M<sub>a</sub>), says S<sub>c</sub>M<sub>c</sub> is parallel to CD (it is parallel to CF), and ends `NS<sub>c</sub> = NM<sub>c</sub> = NF = R/2` (the last point should be H<sub>c</sub>, the altitude foot, not F). The logic test shows those literal statements fail on the opening triangle and that the corrected ones hold on thousands of triangles. The theorem itself is true; only those labels are wrong.

## Why the radius is half

The applet writes N in two ways. It first stores the centroid of A, B, C in N and then overwrites N with the midpoint of O and H; the centroid has no part in the picture. The circle it draws is the circumcircle of the three side midpoints M<sub>a</sub>, M<sub>b</sub>, M<sub>c</sub>, whose centre turns out to be that same midpoint of O and H and whose radius is `R/2`. Tick Hint and choose a corner to see the construction: N joined to the altitude foot, to the H-midpoint and to the side midpoint, plus the antipode and the reflection K of H in the opposite side. Those reflections K<sub>a</sub>, K<sub>b</sub>, K<sub>c</sub> lie on the circumcircle, as the older proof of the orthocenter reflection says.

## How this differs from Nine Point Circle

The sibling applet Nine Point Circle has a different page and a different proof. It shows three rectangles from Hubert Shutrick's argument, finds N as the circumcenter of the medial triangle and takes a mean of three distances for the radius; it never mentions O, the antipodes or `r = R/2`. This Simple applet uses Nikolin's antipodes and writes N as `(O + H)/2` directly. Its four checkboxes are altitudes, perpendicular bisectors, hint and names, all starting unticked; Reset has been added for the web page. The test compares a second transcription of the applet's own `Compute` with this port on all 13,800 ordered triples of a 5×5 grid and 600 random triangles, then checks the claims on more than 3,000 triangles. One bytecode quirk is kept: when two points used by `Prorate` are less than 0.1 apart it returns the first point unchanged, so reflections and antipodes collapse on almost-flat triangles.

:::tip
Tick Hint, then click a corner or focus it and press an arrow key: the status line tells which corner's proof step is drawn.
:::
