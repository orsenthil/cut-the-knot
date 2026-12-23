---
game: "This is a picture to explore, not a game to win: a blue small copy lies on a big rectangle, and one spot of the copy sits right on top of the same spot of the big one."
howToPlay: Drag the blue rectangle or any of the eight blue dots, or focus one and use the arrow keys, and change the size with the slider.
---

Think of the two rectangles as a big map and a small map of the same land, with the small one tossed onto the big one. Somewhere there is a town printed on the small map exactly on top of the same town on the big map. The black dot P marks it, and each coloured line runs from P to a corner of the big rectangle and to its twin corner on the copy.

## Why there must be such a point

Sending every spot of the big rectangle to its twin is a [similarity](wiki:Similarity_(geometry)). When the copy lies inside the big rectangle, [Brouwer’s fixed-point theorem](wiki:Brouwer_fixed-point_theorem) promises at least one spot that does not move. Because the copy is smaller there can be only one: two unmoved spots would keep their distance, and the map shrinks every distance. It is a [contraction](wiki:Contraction_mapping), so you can even find P by drawing the copy inside the copy inside the copy: the nest closes down on it.

P exists even when the copy hangs outside, as long as the two are not the same size and the same way up. And P is inside the copy exactly when it is inside the big rectangle.

## Parallel sides: a pure stretch

If matching sides are parallel, P is the centre of the [homothety](wiki:Homothety) that turns one rectangle into the other, so the lines AA′, BB′, CC′ and DD′ through matching corners all pass through it. (A copy turned half way round has a negative stretch, and P then lies between each corner and its twin.) The page’s proof needs two small repairs. It finds P on AA′ with `AP/A′P = AB/A′B′` from two different pairs of lines and says the two points are the same; but as plain lengths two points of a line have the same ratio, one between A and A′ and one beyond them, so the ratios must carry a sign. And it says AA′ and BB′ cannot be parallel, yet when a side of the copy lies along its twin side, the two lines through their ends are one and the same line, and another pair of corners is needed.

## Turned copies: four circles

Otherwise the map is a [spiral similarity](wiki:Spiral_similarity): a turn about P together with a resizing from P. Every matching pair of sides is then inclined at the same angle θ, so the angle APA′ is θ and P lies on a circle through A and A′ of radius `AA′ / (2·|sin θ|)`. That circle also passes through the point where side AB meets A′B′, and where AD meets A′D′. So there are exactly four circles, one for each pair of twin corners, and all go through P. The page says a different pair of sides would give different circles: it only picks a different two of these same four. It also calls the figures “two similar triangles” where it means rectangles. And the equal angles alone are not enough: the copy must not be flipped over, since a mirror image has its sides inclined at unequal angles.

## Same size

Set the size to 1.00. A turned copy is then a plain [rotation](wiki:Rotation_(mathematics)) about P, and half way round it is a reflection through a point. But a copy that is the same way up is only a [translation](wiki:Translation_(geometry)): unless it lies exactly on the big rectangle, no point stays put, and as the turn gets close to zero P runs off to infinity.

## What was kept and changed from the applet

The applet draws P by construction (from the corner lines when the lower side of the copy is level to within one unit, from two circles otherwise); this page solves `P = f(P)` directly, and the logic test finds the same point and circles. It also shows P where the applet’s drawing broke down, for instance with A′ on A. As in the applet, dragging a big corner reshapes the copy but keeps its diagonal, so the slider’s number may no longer be the true ratio, and a turn within about 6° of level or upside down is snapped to level. Three things differ: after a big corner is dragged across the middle, the copy no longer flips on every further movement; a big corner stops just short of the middle lines; and the copy’s centre stays on the picture. The black dot, the size under the picture and Reset are new.

:::tip
Set the size to 1.00, then turn the copy with one of its corners until it is nearly the same way up as the big rectangle, and watch where P goes.
:::
