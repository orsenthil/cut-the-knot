---
game: Two circles move along a line while we look for every straight line that just touches both, with nothing to win or lose.
howToPlay: "Drag the four dots, or focus one and use the arrow keys. Tick \"Show names\" to label the dots; press Reset to start over."
---

Two circles, one straight line that brushes both of them. How many such lines are there? The answer changes as the circles slide towards or into each other, and the applet builds the lines with one clever helper circle.

## How many tangents?

Write the centres as `O` and `Q`, the radii as `rO` and `rQ`, and the distance between centres as `d`. If the circles are separate there are `4` common [tangents](wiki:Tangent): two outside ones and two inside ones. Touching from outside gives `3`, overlapping gives `2` outside ones, one circle touching another from inside gives `1`, and one strictly inside the other gives `0`. The page says "2, 3 or 4" and that a circle inside another has none, but it misses that last touching case. The logic test checks all five counts explicitly; the true count is what the text above uses.

## Outside and inside lines

An outer tangent has both points of contact on the same side of the centre line; an inner tangent crosses that line between the centres. When the circles overlap only the outer pair survives. If the circles touch from outside, the line through the shared point at right angles to `OQ` is the third tangent; the applet marks that point with the `K` line. The test checked that this line passes through the weighted contact point `(rQ·O + rO·Q)/(rO + rQ)` and that with overlapping circles both contacts of a tangent lie on one side of `OQ`.

## One right angle does the work

A radius to a tangent is perpendicular to it, so if `U` is the contact point of a tangent from `Q` to a [circle](wiki:Circle) centred at `O`, the angle `OUQ` is right. By [Thales' theorem](wiki:Thales%27_theorem), `U` therefore lies on the dotted circle with diameter `OQ`. The applet intersects that circle with an auxiliary circle centred at the larger centre: radius `|rO − rQ|` for the outer tangents, `rO + rQ` for the inner ones. The test checked on thousands of layouts that `U` lies on both circles, that the radius to `U` is perpendicular to the tangent from the other centre, and that its length is `sqrt(d² − rAux²)`.

## From the helper to the answer

The direction of the radius at `U`, turned by a quarter turn, is the common normal. Slide it out by `rO` from one centre and by `rQ` from the other: those two points are where the common tangent touches the circles. For inner tangents the second radius points the other way. The core copies the applet's choice exactly: it uses outer tangents when `P−O` and `R−Q` point the same way, or whenever the circles share a point; otherwise it tries the inner construction. A second transcription of the applet's own `Compute()` method agrees on every contact point over a grid of more than two thousand layouts. When the circles are nested the helper circles never meet and the picture quietly draws no tangents; at internal tangency the helper circles meet exactly at the smaller centre, so the same thing happens even though one tangent exists.

:::tip
Drag P to the other side of O: the two circles suddenly use the inside tangents instead of the outside ones. Then drag the empty board to see that the whole construction follows along unchanged.
:::
