---
game: Two circles slide along a line. Look for straight lines that just touch both, and see how a dot on one circle points the way.
howToPlay: "Drag the five dots, or focus one and use the arrow keys. Tick \"Show names\" to label them; press Reset to start over."
---

Two circles and one straight line that brushes both of them: how many such lines are there, and how can a single point on one circle help you find them? This applet uses a point called a centre of similitude, the place where the common tangents aim.

## How many tangents?

Let the centres be `O` and `Q`, the radii `rO` and `rQ`, and the distance between centres `d`. Separate circles have `4` common [tangents](wiki:Tangent): two outside and two inside. Touching from outside gives `3`; overlapping circles give `2` outside ones; touching from inside gives `1`; one circle strictly inside another gives `0`. The applet's page says the count is 2, 3 or 4 and that a circle inside another has none. It misses internal touching, where one tangent remains. The logic test checks all five counts; the text here uses the true ones.

## Outside, inside, and the third line

An outer tangent has both points of contact on the same side of the centre line `OQ`; an inner tangent crosses that line between the centres. When circles overlap, only the outer pair survives. If the circles touch from outside, the line through the shared point at right angles to `OQ` is a third tangent; the applet marks its contact point `K` with an orange line. When circles are apart and neither is inside the other, the extra pair of inner tangents crosses between the centres. In the picture you can switch which pair is drawn by dragging `P` to the other side of `O`.

## Where the tangents aim

Any two [circles](wiki:Circle) are scaled copies of one another. They have one or two centres of similitude on the line joining their centres, and every common tangent passes through one of them: the outer tangents through the outer centre, the inner tangents through the inner centre. When the radii are equal the outer centre is at infinity, so the two outer tangents are parallel. The test checked over hundreds of layouts that the drawn tangents pass through `C`, and that `C` is at `(rQ·O − rO·Q)/(rQ − rO)` for outer tangents or `(rQ·O + rO·Q)/(rO + rQ)` for inner ones, with `C` on `OQ`.

## From M to N to the answer

Choose a point `M` on the first circle and draw a line through `Q` parallel to `OM`. It meets the second circle twice: `N = Q ± (rQ/rO)·(M − O)`. These two points are the images of `M` under the two [similarity](wiki:Similarity_(geometry)) transformations of the circles. The line joining `M` to the same-sense image passes through the outer centre, and the line joining it to the opposite-sense image passes through the inner centre. The applet picks the image that matches the tangents it is drawing, so `M`, `N` and `C` always line up. The logic test confirmed both alignments, that `N` lies on the second circle, and that `QN` is parallel to `OM` with the sign chosen by the tangent pair. Once the centre is known, drawing tangents from it to either circle is the same last step as in the [right-angle](wiki:Thales%27_theorem) construction in Tangent to Two Circles I.

:::tip
Drag M around its circle and watch the dashed line swing around C: the tangents do not change, but their aiming point stays put. Then drag P across O to switch from outer to inner tangents and watch the aiming point jump between the two centres.
:::
