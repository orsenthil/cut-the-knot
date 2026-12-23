---
game: "This is a picture, not a game: nobody wins, but see if you can put A on B's red polar line."
howToPlay: "Drag O, R, A or B, or press Tab and use the arrow keys (Shift for bigger steps). Tick \"Show names\" to name the dots, or press \"Reset picture\" to start again."
---

Two red lines, two movable points, and a circle. Put A on the line belonging to B and something happens to the line belonging to A. That is La Hire's theorem, and the applet was made to let you find it by playing with the dots.

## The mirror inside the circle

The circle has centre O and radius R. Each point P has an inverse point P&prime; on the ray from O, placed so that `OP &times; OP&prime; = R&sup2;`. The red line through P&prime; at right angles to OP is called the [polar](wiki:Inversive_geometry) of P. Drag R to change the circle and watch both red lines swing around: they are always perpendicular to the ray from O to their own point.

## Why the favour is returned

A point lies on B's polar exactly when `(A&minus;O) &middot; (B&minus;O) = R&sup2;`. That expression is symmetric: swapping the names A and B does not change it. So if A is on B's polar, B must be on A's polar. The page also proves this with two right triangles: `OA/OB = OC/OD`, hence `OA &times; OD = OB &times; OC = R&sup2;`. The logic test checked the symmetry and both products at 560 grid positions, with A placed all along B's polar.

## When the three dots line up

The page warns that its triangle proof fails when O, A and B are in a straight line: the two polars are parallel and the triangles squash into segments. The statement itself still holds &mdash; then A is exactly the inverse of B and B is the inverse of A. The test checked this special case too. One small difference from the exact theorem: the applet calls a "touch" whenever A is within 1.5 drawing units of B's polar, and that test is not symmetric when A and B are at different distances from O. The blue lines and the two green dots appear at that moment even if A is a hair off the line.

## What changed from the old applet

The [original page](https://www.cut-the-knot.org/pythagoras/LaHire.shtml) still asks for a Java plug-in. This port keeps the same opening picture (O at one fifth across and two thirds down, R one eighth of the height to the left, A four radii out, B two radii up), the same four draggable points, the same Show names option and the same red polars, blue joins and marked inverse points. It draws them in SVG with today's colours, makes the three little eyes simpler, and adds a Reset button; the mathematics is unchanged.

:::tip
Try dragging B close to the circle, then use the arrow keys on A until A lands on B's red line. Look at where the blue ray from B cuts its line: that dot is the inverse of B.
:::
