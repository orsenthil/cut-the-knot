---
game: "This is a picture, not a contest: stretch a regular polygon and watch the shapes built on its sides."
howToPlay: Move the four sliders, change N, or drag the two dots on the dashed polygon. Press Check the centres to test the pattern.
---

Already surprised? Stretch a regular polygon any way you like, build a fresh regular polygon on each of its sides, and the centres of those new shapes still sit at the corners of a regular polygon. Nothing about the stretch seems to survive — except this pattern.

## A stretched regular polygon

Start with a [regular polygon](wiki:Regular_polygon) Q: all its sides and angles are equal. Push every point through the same [affine transformation](wiki:Affine_transformation) — here the four sliders are the matrix `[[a11, a12], [a21, a22]]`, each value divided by 100. The dashed shape becomes the thick one. Its sides may be different lengths, but the two halves still match: every triangle is a stretched equilateral triangle, and every parallelogram is a stretched square.

The applet draws the thick polygon as the affine image of the dashed one, so both shapes are always related exactly, whatever the sliders say.

## Build a regular polygon on every side

On each side of the thick polygon, put up a regular N-gon of its own. To draw one, turn the incoming edge by `180° − 360°/N` at every corner; after N turns you arrive back where you started. The applet only draws one orientation; the theorem also holds when every new polygon faces the other way. The logic test builds both.

## The centres make a regular polygon

This is the Napoleon–Barlotti theorem. Write the corners of the dashed polygon as complex numbers `O + r·e^(iθ)·η^j` with `η = e^(2πi/N)`. An affine map sends them to `O + u·η^j + v·η^(−j)`, where `u = (r/2)((a11+a22) + i(a21−a12))e^(iθ)`. Adding the N corners of the erected polygon and dividing by N cancels the `v` part completely: its centre is `O + u(1+η)η^j`. Those are the corners of a genuine regular N-gon — the `v` term, the part that makes the stretch lopsided, has disappeared.

Its radius is `r·|(a11+a22) + i(a21−a12)|·cos(π/N)`. The logic test checks this formula for every N from 3 to 30, at the slider extremes and on hundreds of random matrices, and it also checks the theorem for [Napoleon's theorem](wiki:Napoleon%27s_theorem) (N = 3) and the parallelogram–square case (N = 4). If the matrix is a reflection (`a11+a22 = 0` and `a21 = a12`), `u = 0` and all the centres fall on top of one another — a regular polygon shrunk to a point.

## What the old applet drew

The Java applet rounded every centre to a whole screen pixel; this page keeps the exact numbers, so the green corner dots can sit between pixels. Its bytecode also contains drag code that never received any draggable points, so here the two dots turn the dashed polygon instead: turning it changes nothing about the theorem. The live cut-the-knot article now embeds a GeoGebra illustration in place of the old Java applet; the words printed beside it are still the same theorem checked on this page.

:::tip
Try setting a11 = +1, a12 = 0, a21 = 0, a22 = −1: the thick polygon flips, and all the green centres collapse into the middle.
:::
