---
whatItShows: Three circles sit at the corners of a triangle, and three lines drawn from them always meet in one point.
howToPlay: Drag any dot with a mouse or finger, or focus a dot and use the arrow keys. The buttons show the hidden lines or hide the meeting point.
---

Three circles sit at the corners A, B and C of a triangle. Draw the two internal common tangents of each pair of circles and mark where they cross: D for the circles at B and C, E for C and A, F for A and B. Join D to A, E to B and F to C. However the circles are moved, the three joining lines pass through a single point.

## Where the tangents cross

Take the circles at B and C, with radii `rB` and `rC`. A line tangent to both of them touches them on opposite sides, and the two such lines meet at D on the segment BC. Around D the two circles are [homothetic](wiki:Homothety): one is the other turned half a circle and scaled. So `BD/DC = rB/rC`. Equivalently, the right triangles from D to each centre are similar. The [tangent lines](wiki:Tangent_lines_to_circles) that the applet intersects give the same point as the weighted average `D = (rC·B + rB·C)/(rB + rC)`; the logic test checks the two against each other on hundreds of circle pairs.

## Ceva's theorem

In a triangle ABC, take D on BC, E on CA and F on AB. [Ceva's theorem](wiki:Ceva%27s_theorem) says the three lines AD, BE and CF are [concurrent](wiki:Concurrent_lines) exactly when

`(BD/DC) · (CE/EA) · (AF/FB) = 1`.

## Why the product is one

The same homothety argument at the other two corners gives `CE/EA = rC/rA` and `AF/FB = rA/rB`. Multiply them and everything cancels:

`(rB/rC) · (rC/rA) · (rA/rB) = 1`.

That is the whole proof of R. S. Hu's corollary: the three lines must meet because the product of the ratios is 1. It holds for any three circles that are mutually external, which is what makes the tangents real. The test also checks the product numerically, and checks that the three lines meet, on a grid of triangles and hundreds of random ones.

## About this applet

The Java applet `ThreeCirclesAndCeva` is embedded on its own page, *An Application of Ceva's Theorem*. The explanatory page *Ceva's Theorem* now shows a GeoGebra figure for this corollary instead of the Java applet, so this port follows the applet itself: the 580×460 canvas, the starting radii 40, 60 and 80, draggable centres and radius points, and the same D, E and F. Two small differences: the applet silently drops all three red lines as soon as two circles touch or overlap (its tangent code raises an exception), while this page says so in the status line; and the meeting point K is drawn here but not by the applet. Nothing is won or lost: this is an illustration.

:::tip
Try making one circle much larger than the others: the crossings slide along the sides, but the three lines still meet.
:::
