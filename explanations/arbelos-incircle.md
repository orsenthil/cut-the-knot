---
game: "This is a picture, not a game: a big half-circle with two smaller ones cut out, and one circle tucked inside."
howToPlay: Drag point C along the bottom line, or focus it and press the arrow keys. Tick the boxes to show the point names or the three joining lines, and press Reset to start over.
---

Move the middle point and the circle changes size and position. Yet three straight lines always meet at one point, and that point sits right on the circle. It even tells you where the circle touches the big arc.

## The shoemaker's knife

An [arbelos](wiki:Arbelos) is what is left inside the big [semicircle](wiki:Semicircle) on AB after the two smaller ones on AC and CB are cut away. Write `r1 = AC/2`, `r2 = CB/2` and `R = r1 + r2`. The circle tucked into the gap is tangent to all three arcs. Its radius is `rho = r1*r2*(r1+r2)/(r1*r1 + r1*r2 + r2*r2)`, and its centre is `2*rho` above the baseline. The logic test checked both formulas at 1,200 positions.

## Where the circle touches

Draw the line from the centre of each arc to the centre of the small [circle](wiki:Circle). Where that line meets the arc is exactly a touching point: D on the big arc, E on the left one and F on the right one. The distances to the three arc centres are `R - rho`, `r1 + rho` and `r2 + rho`. Woo's proof uses an [inversion](wiki:Inversive_geometry) that swaps A and C (and another that swaps B and C), turning the arcs into straight lines.

## Three lines, one point

Let M and N be the highest points of the left and right arcs. The page claims that AN, BM and CD all pass through one point S, and that S lies on the incircle. In words: S is where AN meets BM, and the line from C through S lands on the big arc exactly at D. This gives a way to draw the incircle without solving any equation. The test checked the three lines and the on-circle claim at all 1,200 positions; every one agreed to better than a millionth of a board unit.

## A note on the source

The statement and proof are P. Y. Woo's, as the cut-the-knot page says. Two small differences from the old Java applet are deliberate. The applet nudges its big circle one screen unit downward to break a tangency at C, so its circle is up to about 1.5 units from the true one; this page uses the exact circle. The applet's first answer is also the mirror circle below the baseline, while the arbelos is above it, so this page draws the second answer. Finally, C is kept on the baseline here: the applet let it wander off the line, which stops the shape from being an arbelos.

:::tip
Try putting C halfway between A and B: the circle is then as large as it gets, with radius AB/6.
:::
