---
game: Drag the corners of a triangle and watch one circle follow nine marked points.
howToPlay: Drag a blue corner with a mouse or finger, or focus one and use the arrow keys. Pick a rectangle button to see the proof step, press Show names to label the points, or press Reset to start again.
---

A triangle has three corners, three sides and three altitudes. Mark nine places on it — three side midpoints, three feet of the altitudes and three midpoints between the corners and the orthocenter. The surprise is that one circle passes through every one of them, whatever shape the triangle has.

## Nine points, one circle

Write M<sub>A</sub>, M<sub>B</sub>, M<sub>C</sub> for the midpoints of BC, CA and AB; H<sub>A</sub>, H<sub>B</sub>, H<sub>C</sub> for the feet of the altitudes; and A<sub>H</sub>, B<sub>H</sub>, C<sub>H</sub> for the midpoints of HA, HB and HC, where H is the [orthocenter](wiki:Orthocenter). The original page states exactly: <q>In ABC, the midpoints of the sides, the feet of the altitudes, and the midpoints of the segments connecting the orthocenter with the vertices, lie on a circle, known as the 9 point circle.</q> Its centre N is the circumcenter of the triangle made by the three side midpoints; the applet draws the radius as the mean of the distances from N to those three midpoints. Press Show names to find each point on the picture.

## Three rectangles with one centre

The segment M<sub>B</sub>M<sub>C</sub> is a [midline](wiki:Midsegment_(geometry)) of ABC, parallel to BC and half as long; B<sub>H</sub>C<sub>H</sub> is the same kind of midline in HBC. So M<sub>B</sub>M<sub>C</sub>B<sub>H</sub>C<sub>H</sub> is a [parallelogram](wiki:Parallelogram). It is even a [rectangle](wiki:Rectangle): M<sub>B</sub>C<sub>H</sub> is a midline of AHC, hence parallel to AH and perpendicular to BC. The other two corners give two more rectangles. Their diagonals are M<sub>A</sub>A<sub>H</sub>, M<sub>B</sub>B<sub>H</sub> and M<sub>C</sub>C<sub>H</sub>, and diagonals of a rectangle meet at their midpoints — so all three rectangles have the same centre N. That already puts the six midpoints on one circle. The Rectangle A/B/C buttons show each one; the long dark lines are its sides and the dashed blue ones are its diagonals.

## Right angles bring in the feet

The angle at H<sub>A</sub> in the triangle A<sub>H</sub>H<sub>A</sub>M<sub>A</sub> is right, because AH meets BC at right angles. Since A<sub>H</sub>M<sub>A</sub> is a diameter of the circle we just found, [Thales' theorem](wiki:Thales%27_theorem) puts H<sub>A</sub> on that circle too. The same argument works for H<sub>B</sub> and H<sub>C</sub>. That is all nine points, with no trigonometry needed.

## What the logic test checked

The claim holds. A second transcription of the applet's own `Intersect`, `FindAltitude`, `FindCircumcenter` and `Compute` matches this port on all 13,800 ordered triples of a 5×5 grid and on 600 random triangles. Of 3,304 further sample triangles (2,300 grid choices, 1,000 random triangles and four special cases), 1,885 were non-degenerate; on every one of them the largest relative gap between a marked point and the drawn circle stayed below 3×10<sup>-12</sup>. The test also checks each rectangle's right angles and common centre, the three diameters, and the identities `r = R/2` and `N = (O + H)/2`. Flat triangles and collapsed rectangles are skipped: the applet's `Intersect` returns NaN there and draws no circle.

## Not the Fermat-point picture

This applet is different from Nine Point Bradley. That one starts with the Fermat point F and the nine-point centres of ABF, BCF and CAF, and claims their triangle is equilateral and that F, the centroid and those centres lie on a circle with FG as a diameter. Here there is no Fermat point: just the elementary existence proof sent to Bogomolny by Hubert Shutrick. Two small applet quirks are kept: the Show names box starts unticked because the live page never sets the `ShowNames=1` parameter, and init computes a value it never uses for A's height, placing A 20 units from the top instead. The mean-radius computation is also kept, even though the three distances are equal in exact arithmetic.

:::tip
Press Show names, then drag one corner until the triangle is nearly flat: all nine points stay on the circle until the triangle collapses.
:::
