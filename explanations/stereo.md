---
game: "This is a picture to explore: a square of random dots hides a shape that floats out of the page if you look at it the right way."
howToPlay: Look at the two guide dots above the picture and let your eyes drift apart, as if gazing far behind the screen, until a third dot appears between them. Keep that gaze and look down at the dots.
---

The picture contains no shape at all: it is only dots, with no outline anywhere. Yet two eyes find a shape in it. The trick is that the dots repeat, and how far apart the repeats are depends on how far away the shape should look.

## Two lines of sight

Put the eyes `E` apart and the page a distance `D` in front of them. A point a distance `d` behind the page is seen along two lines, one from each eye. By [similar triangles](wiki:Similar_triangles) these lines cut the page `s = E &middot; d / (D + d)` apart. So to make you see a point at depth `d`, draw the same dot twice, `s` apart: the left eye picks one copy and the right eye the other.

## The applet's depth rule

The applet gives every spot of the hidden picture a depth `z` from 0 (far) to 1 (near) and puts that spot `(1 &minus; z/3)&middot;D` behind the page. The two copies of a dot are then

> `s(z) = (1 &minus; z/3) E / (2 &minus; z/3)`, with `E` = 2.5 &times; 72 = 180 pixels

apart: 90 pixels for the far background (`z` = 0) and 72 for the shape (`z` = 1). Nearer things get closer copies, which is why the guide dots are 90 pixels apart. The logic test draws the two lines of sight and confirms the formula.

## Making the dots agree

Each row is made on its own. Every spot says &ldquo;the dot at `x &minus; s/2` must equal the dot at `x + s/2`&rdquo;. These demands can chain (a dot may have to match two others), so the program links them into groups of dots that must all look alike. Then it goes from right to left: a dot that is not in anyone's group gets a random colour, and every other dot copies the one it is linked to. The test checks that every demand is met in every row of every shape and pixel size, and that a flat picture repeats exactly every `round(90 / pixel size)` cells.

The applet leaves out the test for parts of the scene that hide one another, which fuller versions of the method include; the shapes here are simple enough that it is not missed.

## What was changed

The applet drew &ldquo;28&rdquo; and &ldquo;USA&rdquo; with the computer's own Arial letters and read the picture back, so they looked different on each machine; here they are drawn from strokes. Its dots were new at every redraw; here they change when you press New dots. The picture size is fixed at 300 pixels. &ldquo;Show the hidden shape&rdquo; and the guide dots are new. The cut-the-knot page itself says only &ldquo;Single Image Stereograms&rdquo; and points to an explanation, so it makes no claim to check.

:::tip
Try pixel size 1, then 7, with the same shape. Which is easier to see, and why? Then show the hidden shape and look at the dots again.
:::
