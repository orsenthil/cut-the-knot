---
game: "This is a picture to explore: an oval sits inside a triangle and touches each side once."
howToPlay: Drag a touch dot along the oval, or drag a corner of the faint frame to change its shape. Focus a dot and use the arrow keys, then press Check the theorem.
---

Move the dots and the oval changes shape. Yet the three lines drawn from the triangle's corners to the opposite touch points still go through the same spot. Why should an oval be as good as a circle here?

## Three touches make a triangle

A [tangent](wiki:Tangent) just grazes a curve at one point instead of cutting through it. The three tangents at the dots on this [ellipse](wiki:Ellipse) meet in pairs to make the corners of a [triangle](wiki:Triangle). If the ellipse has centre `(cx, cy)` and half-widths `a, b`, the tangent at `(xA, yA)` obeys `(x−cx)(xA−cx)/a² + (y−cy)(yA−cy)/b² = 1`. The logic test checks this equation at both ends of every tangent on 4,621 diagrams, including very stretched ovals.

## Corners joined to the opposite dots

Each corner is named for the dot it faces, so corner `A1` faces touch point `T1`. Join each corner to its own dot: these are the three cevians of the triangle. [Ceva's theorem](wiki:Ceva%27s_theorem) says they meet at one point when the products of the side ratios are equal. The point is called the [Gergonne point](wiki:Gergonne_point), and the applet labels it `G`. The page's claim held in every one of 4,621 configurations tested: all three lines passed through `G`, with a relative error below `1e−9`. The applet finds `G` by averaging the three pairwise line crossings; because the lines really do concur, that average is their common point.

## Why the oval does not matter

The cut-the-knot page argues by [projective geometry](wiki:Projective_geometry): straight lines stay straight, touching stays touching, and one meeting point stays one meeting point when the whole picture is mapped. A circle can be stretched and slanted into any non-degenerate [conic](wiki:Conic_section), including this ellipse, by an [affine map](wiki:Affine_transformation). So a proof for the circle's incircle already proves the ellipse picture. The test maps a circle this way and confirms that the three lines still concur.

## When there is no point to draw

If two touch dots are dragged onto each other, their tangents are the same line and no triangle corner can be found. The applet's number code returns a NaN (not a number) when two lines are nearly parallel, and it hides the cevians and dots. The test checks this edge case too: there is simply no `G` to show until the dots are pulled apart again. The only changes in this port are the look and the buttons; the geometry, ranges and messages follow the applet.

:::tip
Try dragging one touch dot onto its neighbour and then away again: watch G disappear, then return to the same meeting point of the three lines.
:::
