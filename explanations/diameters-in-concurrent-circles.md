---
whatItShows: Three circles that all pass through one point, and the lines that might run straight through their middles.
howToPlay: Drag the dots O, P, Q and R, or focus one and press the arrow keys. Tick the boxes to show point names or the faint triangle.
---

The original page asks a question it calls a mathematical droodle: three circles meet at one point O and meet each other again at D, E and F. The lines OD, OE and OF hit the circles again at A, B and C. If OA and OB go straight through the centres of their circles, must OC do the same?

## The exact claim

The answer is yes. `OA` is a [diameter](wiki:Diameter) exactly when the circle's centre lies on the segment from O to A. The page says that once two of these three segments are diameters, the third must be too. The logic test builds 3,000 exact arrangements with two diameters in them and finds the third in every one. It also finds arrangements with only one, so having just one is not enough. The applet uses a tolerance of `0.05` when it decides whether a centre lies on a segment, so a very near miss can light up a dot.

## How the other points are found

Circle (P) has centre P and passes through O; (Q) and (R) are built the same way. D is the second meeting point of (Q) and (R), E of (P) and (R), and F of (P) and (Q). Each such pair shares the line through O perpendicular to the line joining its two centres: their [radical axis](wiki:Radical_axis). Then A is where the line OD meets circle (P) again, B is where OE meets (Q), and C is where OF meets (R). The port's core uses the same quadratics and the same choice of "the other intersection" as the applet's bytecode.

## Why the third diameter follows

Invert the picture in a circle centred at O. Each circle through O turns into a straight line, and the three new lines form a triangle whose vertices come from D, E and F. Lines through O stay lines through O, so AD, BE and CF become three lines through O in that triangle. A diameter is perpendicular to its circle, and inversion keeps angles, so two of those lines are altitudes. Their meeting point is the [orthocenter](wiki:Orthocenter), which forces the third line to be an altitude as well. Inverting back gives the third diameter. There is a plain algebra version too: write p, q, r for the vectors from O to the three centres; all three diameters occur exactly when `p&middot;q = p&middot;r = q&middot;r`.

## The eyes and the faint triangle

The original droodle has three small eyes that open when all three diameters are found; this page keeps that little sign. The "Show hint triangle" box draws the dashed triangle ABC, matching the applet's extra option. One harmless quirk is kept: the old page passes a parameter named `ShowNames`, but the bytecode reads `show`, so the point labels start hidden even though the page asks for them. The "Show names" box turns them on. The page also notes that the whole result still works with radical axes in place of common chords; that wider claim is not tested here.

:::tip
Try to make OA and OB diameters, then guess where C must land before you turn on the hint triangle.
:::
