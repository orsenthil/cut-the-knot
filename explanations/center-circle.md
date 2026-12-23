---
game: Drag the ends of the lines and watch a growing chain of circles appear around them.
howToPlay: Drag a dot with a mouse or finger, or focus it and use the arrow keys. Press the buttons to show circles, centers and the meeting point, and use 1&ndash;7 to show or hide each line.
---

A handful of straight lines can hide a surprising amount of circular order. Bring three of them together and a circle appears; add a fourth and four more circles appear, all meeting in one spot. Keep going and the same kind of chain keeps growing.

## Three lines make the first circle

Three lines cross in three points. The circle through those three points is their [circumcircle](wiki:Circumcircle), and the applet calls it the first *center-circle*. Drag any endpoint and the three crossings move with it, so the circle moves too.

## Four lines: a point and a circle

A set of four lines contains four different triples. Draw the four circumcircles: they all pass through one point, the [Miquel point](wiki:Miquel_point). Now put a dot at each circle's center: those four dots are [concyclic](wiki:Concyclic_points), and the circle through them also passes through the Miquel point. The logic test checks this on hundreds of four-line layouts.

## The chain keeps growing

With five lines there are five sets of four. Their five circles again meet at one point, and their centers lie on one circle. With six lines the six circles meet at a point, with seven the seven do, and so on — this is the center-circle side of [Clifford's chain](wiki:Clifford%27s_circle_theorems), studied by [Frank Morley](wiki:Frank_Morley). The logic test follows the applet's own construction on hundreds of random layouts with three to seven lines and finds the common point every time: `circle(P, centers) through every child circle`.

## One sentence on the article is too broad

Just after the four-line case the article says the common point "is also incident to this latter center-circle." For four lines that is true — the Miquel point lies on the circle through the four centers. Read as a claim for every number of lines, it is false. In the logic test the point lies on that circle in 198 of 200 random four-line layouts, but it misses that circle in 580 of 600 random layouts with five, six or seven lines — the gap is small enough to fool a picture, but the claim is not true. What stays true at every level is that the child circles share a point and their centers share a circle; only at four lines do those two facts reliably meet at the same spot.

:::tip
Try showing four lines and pressing Show circles, Show centers and Show point together: the small dot sits right on the outlined circle. Add a fifth line and watch the new small dot step off its circle — that is the sentence above failing in front of you.
:::
