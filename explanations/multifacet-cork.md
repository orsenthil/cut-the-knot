---
game: This is a plug that can pass through a round hole, a square hole and a triangular hole; look at its flat slices to see why.
howToPlay: Drag the dots or focus them and use the arrow keys to turn the plug, tilt it and move the slice. Use the buttons and the slider to change how it is drawn.
---

One solid can slip through three different holes. The secret is not magic but the way its upright slices compare with the slices of the cylinder that wraps around it.

## The claim on the page

The original page asks for the [volume](wiki:Volume) of a plug with a circular base of radius `R = 1`, a height `H = 2`, and a straight top edge of length `2` directly above and parallel to a base diameter. It says every upright slice perpendicular to that edge is a triangle whose area is half the matching rectangle in the [cylinder](wiki:Cylinder), so by [Cavalieri's principle](wiki:Cavalieri%27s_principle) the plug has half the cylinder's volume: `2&pi; / 2 = &pi;`. The logic test checked this at 1,001 positions across the base, and integrated the slices numerically to `&pi;`: the claim is correct.

## Why three holes fit

Look along the top edge: you see a triangle of base `2R` and height `H`, so it passes a triangular hole. Look along the direction across the base: the top edge and the diameter below it give a square `2R &times; H`, which is `2 &times; 2` on the page. Look straight down: the outline is the base circle of radius `1`. The same object presents all three shapes because each view keeps a different pair of directions.

## Why the slices halve the area

At distance `x` along the top edge, the circle reaches `&radic;(R&sup2; &minus; x&sup2;)` on each side. The cylinder's slice is a rectangle of width `2&radic;(R&sup2; &minus; x&sup2;)` and height `H`. The plug's slice is the triangle on that same width, with its apex on the top edge: area `H&radic;(R&sup2; &minus; x&sup2;)`, exactly half. Adding the slices gives `&int;<sub>&minus;R</sub><sup>R</sup> H&radic;(R&sup2; &minus; x&sup2;) dx = &pi;R&sup2;H / 2`, which is `&pi;` for the page's sizes. That is the familiar area of a [pi](wiki:Pi)-scaled circle, half a cylinder.

## What the Java applet drew

The live cut-the-knot page still embeds a Java applet, which modern browsers no longer run; this port follows its bytecode instead. The applet draws at half the page's scale (`R = 0.5`, `H = 1`) with 25 flat panels, a spinner from 5 to 200 in steps of 5, and a different diagonal on each half of the [triangulation](wiki:Triangulation_(geometry)). Its two checkboxes work only in Solid mode, as here. The page mentions right-clicking to remove panels, but the applet's mouse handlers are empty, so nothing is removed here either; its continuous spin is replaced by drag handles. Finally, the polygonal plug is not the ideal solid: as the panel count grows its volume approaches `H R&sup2;(&pi;/3 + 4/(3&pi;))`, about 0.937 of the ideal. The logic test confirms both volumes and this difference.

:::tip
Turn the plug until the top edge points towards you, then move the slice handle to each end: can you see the triangle shrink while the rectangle keeps exactly twice its area?
:::
