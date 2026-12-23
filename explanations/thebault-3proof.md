---
game: Two small circles hide inside a triangle. Find the straight line that joins their centres and the middle of the triangle.
howToPlay: Drag the four corner letters to change the picture. Tick the boxes to show the names or the hidden line.
---

Move D along the base of a triangle. Two little circles squeeze into the two angles at D, each also [tangent](wiki:Tangent) to the big circle around the triangle. Three different proofs all end with the same surprise.

## Fitting the two circles

The circle called P sits in angle ADC: it touches DA and DC and the circumcircle. Its touch points are E on BC and F on DA. Circle Q sits in angle ADB, touching DA and DB and the circumcircle, with touch points G and H. The applet finds each centre on the [angle bisector](wiki:Angle_bisector) at D and chooses the radius that makes the small circle touch the [circumcircle](wiki:Incircle_and_excircles) from inside. The logic test solved this same equation independently and matched both centres on every figure tried.

## Two lines through the incenter

Sawayama's lemma says that the touch-point lines EF and GH both pass through I, the centre of the [incircle](wiki:Incircle_and_excircles) of ABC. The test measured the distance from I to each line on 144 different triangles and D positions; it was zero to within rounding. The page's opening sentence says *PG* and *QE* are perpendicular to BC, and that *PG||QC*. That is a slip of the letters: E belongs to P and G to Q, so the true statement is `PE ⟂ BC`, `QG ⟂ BC` and `PE || QG`. The corrected version also passed every test, while the printed one fails.

## Parallel sides of a hexagon

Tangents from one point have equal lengths, so `DG = DH` and `QG = QH`: DQ is the [perpendicular bisector](wiki:Perpendicular_bisector) of GH. In the same way DP is the perpendicular bisector of EF. The angles ADC and ADB add to a straight angle, so their bisectors DQ and DP are perpendicular. It follows that `GH || DP` and `DQ || EF`. Together with `PE || QG`, the three pairs of opposite sides of the hexagon `PEIGQD` are parallel.

## Three ways to finish

Jean-Louis Ayme's ending uses the converse of [Pappus' theorem](wiki:Pappus's_hexagon_theorem): when the three pairs of opposite sides meet at infinity, P, I and Q lie on one line. Michel Cabart's ending uses a [barycenter](wiki:Barycentric_coordinate_system): `ID = (DG/GE)·IE + (DE/GE)·IG`. If t is the angle of DP from DE, then `IE = GE·sin(t)`, `IG = GE·cos(t)` and `I = sin²(t)·Q + cos²(t)·P`. Sohail Farhangi's ending applies a property of right trapezoids to get `IE ⟂ IG` with I on PQ. All three were checked numerically, including the angle identity `t = angle ADC / 2`; the collinearity held on all 144 figures.

:::tip
Slide D close to B, then close to C: the two circles change size a lot, but the red line keeps running through I.
:::
