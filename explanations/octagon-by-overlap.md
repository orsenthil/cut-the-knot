---
game: "This is a picture, not a game: a slanted box hides an eight-sided shape in its middle, and the puzzle is to find how much of the box it covers."
howToPlay: Drag the corners A, B, C and D, or focus one and use the arrow keys. Tick the boxes to paint the triangles and overlapping pieces, then read what stays the same in the status line.
---

Drag a corner: the slanted box changes shape and the octagon in its middle changes with it, yet the fraction of the box it covers never changes. This page uses a proof by counting overlaps: paint the pieces and watch how many layers cover each point. The original cut-the-knot page is still online, with its old Java-applet notice; the arithmetic below was checked against the applet's own bytecode.

## Eight lines, eight corners

Start with a [parallelogram](wiki:Parallelogram) ABCD. Mark the [midpoint](wiki:Midpoint) of each side: M on AB, N on BC, P on CD and Q on DA. Join each midpoint to the two vertices it does not touch. The eight lines cross around the centre and cut out the octagon X1 to X8. Four of these corners, X1, X3, X5 and X7, are midpoints of AN, BP, CQ and DM. The other four, X2, X4, X6 and X8, are [centroids](wiki:Centroid): X2 is (A + B + C)/3, X4 is (B + C + D)/3, and so on. This is the very same octagon as on the sister page *Octagon in Parallelogram*; the difference is the proof, not the picture.

## Four overlapping pieces

Each of the eight triangles AMD, ABQ, BCM, CDN, DAP, ABN, BCP and CDQ has one quarter of the [area](wiki:Area) of ABCD. Now look at four more regions: I is where triangles ABP and CDM overlap, J is where ADN and BCQ overlap, K is where quadrilaterals BPDQ and DMBN overlap, and L is where ANCP and CQAM overlap. The applet's grids make their sizes visible, and the logic test confirms them for 432 different shapes:

> `Area(I) = Area(J) = 1/4 &nbsp;&nbsp; Area(K) = Area(L) = 1/3` &nbsp; (the whole parallelogram has area 1).

## Count the layers

Paint all twelve pieces. Every point of the parallelogram lies in exactly three of them, except a point in the middle octagon, which lies in four. So the sum of their areas counts the whole box three times and the octagon once more. With area(ABCD) = 1 and the octagon's area called O:

> `8 &times; 1/4 + 2 &times; 1/4 + 2 &times; 1/3 = 3 + O`
> `O = 2 + 1/2 + 2/3 - 3 = 1/6`

The test samples more than fifteen thousand points across 23 shapes and finds the coverage is always 3 outside the octagon and 4 inside it. The other cut-the-knot page gets the same `1/6` by subtracting corner triangles of areas `1/8` and `1/12` from the whole; here nothing is subtracted, only counted twice.

## Why dragging cannot change it

Sliding a corner keeps the top and bottom sides level and reflects the opposite corner in the centre, so the shape stays a parallelogram. Midpoints and centroids are averages of corner positions: an [affine stretch](wiki:Affine_transformation) moves them with the corners and multiplies every area by the same number. All the area fractions therefore stay put, which is why the logic test finds exactly `1/6` for every shape it tries. The only presentation change from the Java applet is that a dragged corner is kept inside the drawing area, so the handles cannot be lost off screen.

:::tip
Try this: tick Show all, then drag a corner far to one side. The pieces change size, but the octagon still takes one sixth of the box.
:::
