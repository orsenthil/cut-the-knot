---
game: Slide two points along a curved path and watch where their two touching lines meet; there is nothing to win or lose.
howToPlay: Drag a blue point, or focus it and press the left and right arrow keys (Shift for bigger steps). Use the sliders and the three tick boxes to change the picture, and Reset to start again.
---

Two points on a curve, two lines that just touch it, and a crossing point that remembers both of them. The applet below is the Java applet *ParabolaLambert*; its original cut-the-knot page has since replaced the applet with a GeoGebra picture, so the rules and numbers here come from the archived page that really embedded it and from the applet's own bytecode.

## What is on the board

The applet's canvas is 560 by 500 pixels. Its [parabola](wiki:Parabola) has its vertex at (280, 340) and is drawn from the integer rule `y = 500 - 60 - (t*t)/4/60 - 100`. The [focus](wiki:Focus_(geometry)) F is at (280, 280) and the [directrix](wiki:Directrix) is the horizontal line y = 400. Each point A' or B' is the foot straight down from A or B to that line. The two scrollbars put A and B at t = 180 and t = -130, on a range from -250 to 260 in steps of 10.

## One circle and three equal angles

Put A at t and B at u. The two [tangents](wiki:Tangent) cross at `S = ((t+u)/2, 340 - t*u/240)`. The page claims that S is the [circumcentre](wiki:Circumcenter) of triangle A'B'F, that `∠FAS = ∠FA'B' = ∠FSB` and `∠FBS = ∠FB'A' = ∠FSA`, and that triangles BFS, SFA and B'FA' are similar. The logic test checked all of these on every one of the 2,652 pairs with A and B apart, and on 10,000 random pairs off the slider lattice: the largest angle mismatch stayed below a millionth of a degree. It also checked the proof's step that the tangent at A is the perpendicular bisector of FA'.

## When the tangents make a right angle

The last claim is the *orthoptic* property: F lies on the chord AB exactly when S lies on the directrix, and then `∠ASB = 90°`. Both conditions are the same equation, `t*u = -4*60*60 = -14400`: at that spot the tangent slopes `-t/120` and `-u/120` multiply to -1. The test found 14 slider pairs satisfying it, checked both directions of the "if and only if", and found the right angle at each one. For example, A at 180 and B at -80 makes the crossing land exactly on the red line.

## What the applet rounds

The Java code divides with integer arithmetic, so a point's height is a whole number of pixels while its tangent uses the exact slope. The claims above are true for the smooth parabola, and the test checks that version; on the drawn version a point can sit up to one pixel off the curve and the drawn crossing can be up to about eleven pixels from the drawn circumcentre when the two points are close together. The page's proof also calls FSB' a "central angle" equal to twice the inscribed angle FA'B'; that is right only if the central angle is allowed to be reflex when the inscribed angle is obtuse, which the logic test checks explicitly. Finally, the applet has an empty Reset method: the Reset button here restores its opening scrollbar spots and unchecked boxes rather than copying that no-op.

:::tip
Try the 180 and -80 pair: S drops onto the dashed line and the two tangents meet at a right angle. Then tick "Show circle" and watch the circle pass through F, A' and B'.
:::
