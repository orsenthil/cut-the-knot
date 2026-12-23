---
game: "This is a picture, not a game: a red triangle is flipped and turned, and a blue triangle appears whose three sides always match."
howToPlay: Drag a red dot, or focus one and use the arrow keys. Tick the boxes to show the other triangles.
---

Red triangle `P0 P1 P2` is flipped through the fixed point O (every point goes to the point the same distance on the far side of O), and the flipped copy is turned by 60 degrees about O. The blue triangle joins the midpoints of the grey &ldquo;joints&rdquo;, one from each flipped corner to the turned copy of the next. However you drag the corners, it is equilateral. This applet shares its cut-the-knot page with Napoleon's Propeller, whose text is about the other applet, so what is said here comes from this applet's code and from checking it: the logic test tries thousands of triangles.

## What the picture does

The applet reflects each corner through O, `M = 2O &minus; P`, and turns each `M` by 60 degrees about O to get `B`. The joints are the segments `M0 B1`, `M1 B2` and `M2 B0`, and the blue triangle has their midpoints as corners. With &ldquo;Fix center&rdquo; ticked, dragging a corner also moves another one so that the three corners always balance on O: the [centroid](wiki:Centroid) of the red triangle stays at O. The applet starts with two corners on a circle round O and the third chosen to do that.

## Why the blue triangle is equilateral

Read the points as [complex numbers](wiki:Complex_number) with O at zero and let `w` be the 60-degree turn used by the applet (`w&sup2; = w &minus; 1`). The midpoint of the joint is `&minus;(p<sub>i</sub> + w p<sub>i+1</sub>)/2`. The tip of the equilateral triangle on side `P<sub>i</sub>P<sub>i+1</sub>` is `p<sub>i</sub> + w(p<sub>i+1</sub> &minus; p<sub>i</sub>)`, and the centre of that small triangle is `((2 &minus; w)p<sub>i</sub> + (1 + w)p<sub>i+1</sub>)/3`. These two are the same shape of expression: every joint midpoint is the centre of an equilateral triangle on a side of the red triangle, multiplied by one fixed number of size &radic;3/2 (a 150-degree turn about O and a shrink to about 87%). The three centres form the [Napoleon triangle](wiki:Napoleon%27s_theorem), which is equilateral for any triangle, so its scaled and turned copy is too. Tick &ldquo;Show Napoleons&rdquo; to see the pink triangle and compare.

## What the fixed centre adds

The blue triangle is equilateral whether or not the centre is fixed; the computation above never used it. What Fix center buys is that the Napoleon triangle is always centred on the red triangle's centroid, and that is O, so the blue triangle sits exactly around O however the corners move. Untick it and drag one corner: the red centroid wanders, and the blue triangle follows it, still equilateral but no longer around O. Two things are not checked by anything on this page and were left as the applet has them: the applet also lets a corner pushed by Fix center slide off the board, and the labels of two boxes are swapped from what they draw (here &ldquo;flipped copy&rdquo; is the applet's &ldquo;Show rotated&rdquo; and &ldquo;turned copy&rdquo; its &ldquo;Show X&rdquo;).

:::tip
Untick Fix center, drag one corner, and watch the blue triangle keep its shape while it leaves O. Then show the joints and the Napoleons together.
:::
