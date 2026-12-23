---
game: "No one wins here: the picture shows what each coloured circle turns into inside the big circle."
howToPlay: "Drag O or A to change the big circle, drag a coloured circle or its two dots to change that circle, and press \"Add circle\" or \"Remove last circle\". You can also press Tab and use the arrow keys on any dot."
---

The big circle is the "mirror". Its centre is O and A sits on its rim. Every other circle has its own photograph in this mirror, drawn dashed. Drag a circle and its photograph moves in a way that seems strange at first, but nothing about it is random.

## Each point hops along a line through O

In [inversion](wiki:Inversive_geometry) in a circle of radius R, a point X and its image X&prime; lie on the same ray from O with `OX &times; OX&prime; = R&sup2;`. Near points go far and far points come near; O itself has no image. The logic test checked this product and the distance rule `P&prime;Q&prime; = R&sup2; PQ / (OP &times; OQ)` on 500 pairs of points.

## A circle becomes a circle &mdash; or a line

Write d for the distance from O to a circle's centre and r for that circle's radius. Its image is a circle with centre on the same ray, scaled by `k = R&sup2; / (d&sup2; &minus; r&sup2;)`, and radius `|k| r`. When the circle goes through O, `d&sup2; = r&sup2;` and the formula breaks down: the image is a straight line. Both claims on the page were checked on hundreds of circles, including sample points that must land on the image. The old applet switches to the line drawing a little early, whenever `|d&sup2; &minus; r&sup2;| &le; 100` in its 600 by 450 drawing; that is a drawing tolerance, kept here so the picture matches the applet.

## Circles at right angles do not change

A circle whose [tangents](wiki:Orthogonality) meet the big circle at right angles satisfies `d&sup2; = R&sup2; + r&sup2;`. Then `k = 1`, so its image is exactly itself. The page calls these circles invariant, and the logic test confirmed it for 400 such circles. Because angles keep their size, inversion is a [conformal](wiki:Conformal_map) map: invert twice and you are back where you started.

## What changed from the old page

The original page is "Inversion Tool". A [2006 capture](https://web.archive.org/web/20060429223730/http://www.cut-the-knot.org/Curriculum/Geometry/InversionDemo.shtml) shows the Java applet named InversionDemo embedded there; today the same [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/InversionDemo.shtml) runs a GeoGebra remake with the same wording. This port follows the Java code: the same starting points, the same random circle sizes and colours, and the same image formula. The colours and drag limits were adjusted for dark mode and for fingers on a phone; the mathematics was not.

:::tip
Press Add circle twice, then drag a coloured circle until its centre passes through O: watch its dashed image straighten into a line. Drag it back and the line curls up into a circle again.
:::
