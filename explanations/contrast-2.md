---
game: "This is a picture to explore, not a game to win: every gray rectangle is painted the same shade, but some look lighter than others."
howToPlay: Move the five sliders to change the stripes, the rectangles and their shades, or press Reset to start again. Drag a small dot, or focus it and use the arrow keys, to hear what is behind a patch.
---

This is [White's illusion](wiki:White%27s_illusion), an [optical illusion](wiki:Optical_illusion) about how we judge [lightness](wiki:Lightness). The surprise is that the pixels are easy to describe exactly, while what the eye reports is not.

## One shade, six patches

The cut-the-knot page says: "The gray rectangles are of the same shade. The ones that appear lighter are drawn within the darker bands." The applet uses one call to `SetGrayColor` and then fills every patch with that same gray. There is no second color and no hidden shading. The logic test checks all six patches at every slider setting: their gray byte is always the same, and it matches the exact byte that Java's `Color(float)` computes from the patch-shade slider.

> `gray byte = (int)(v / 100 × 255 + 0.5)`, using 32-bit floats

Those floats matter: at 70% Java gives 179, at 90% it gives 230, where rounding in ordinary double precision would give 178 and 229. The test uses the JDK's own answers for all 101 values.

## Where the long edges touch

Each patch is exactly as tall as its band. Its long top and bottom edges therefore touch the bands above and below it. A patch in a dark band has its long edges against light bands; a patch in a light band has its long edges against dark bands. That is why the page says the same illusion appears "even when their longer sides are in the contact with the lighter bands", and that "the background seems to stretch from left to right rather than vertically".

Edward Adelson explained the effect with T-junctions: patches straddling the stem of a T are grouped for the lightness calculation, while the cross-bar acts like an atmospheric boundary. Bogomolny disagrees. He argues that the eye sees one long item cut by darker bands, made of six rectangles rather than three, and that the perceived shade comes from averaging the visible pieces with the occluding pieces. A test can check the six rectangle positions, but it cannot check what an eye perceives: that part is the claim of the page, not a theorem here.

## What the five scrollbars do

Transcribed from `Contrast2Canvas.Draw`, with `n = 6` bands and a canvas `W` by `H` pixels:

> `band height h = round(H × height / 900)`
> `patch half-width r = round(W × (width − 40) / 500)`
> `left column centre = 20 + (width − 40)/3`
> `right column centre = 20 + 2(width − 40)/3`

The test walks every pair the two size scrollbars allow — `W = 0…105` and `H = 40…105`, 6,996 pictures — against a second transcription of the applet's draw loop, and all 1,030,301 triples of the three color scrollbars. One deviation is deliberate: those scrollbars also reach 105, but Java's `Color(float)` throws above 100, so the old applet stopped repainting. This page caps the shade at white and says so in the status line.

## The upright cousin

The page's "applet" link points to the sibling applet Contrast4, the version with dark and light bands standing vertical. Its draw loop swaps the two axes: narrow tall bands and narrow tall patches. This port is Contrast2 and keeps the original horizontal bands. The test checks the transposed shapes in 308 configurations so the two applets cannot be confused.

:::tip
Try dark band 0%, light band 100% and patch shade 50%, then swap the two band shades: the patches are still the same pixels, but the light ones seem to change places.
:::
