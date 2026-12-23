---
game: Slide the corners of a shape one at a time until only three are left, making a triangle that covers exactly the same space; there is nothing to win or lose.
howToPlay: Drag a blue corner along its dotted line, or focus a corner and use the arrow keys (Shift for bigger steps). Change the starting number of sides, zoom, or press Reset to try again.
---

A corner can travel quite a long way without changing the size of the shape. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PolygonToTriangle.shtml) still embeds this Java applet twice and still carries the same explanation; the port follows that page and its code, not a screenshot of an older version.

## An ear that refuses to change size

Take three corners in a row: `a`, `b`, `c`. The two outer ones are joined by a diagonal `ac`, and the triangle `abc` is an ear. If `b` slides along a line parallel to `ac`, its distance from the base never changes, so

> `area(abc) = base &times; height / 2`

stays the same for every position of `b`. That slide is a [shear](wiki:Shear_matrix). The logic test moved a corner to six positions on that line for every corner of every polygon from 3 to 40 sides — nearly five thousand slides — and the ear's area matched to within `1e-10`.

## Two corners you can spare

When the sliding corner reaches the extension of a side next to `a` (or next to `c`), that neighbour falls exactly on the new side `ac`. It can be dropped: the outline looks the same, but the polygon has one fewer corner and the same area. In a convex polygon all three-corner groups are ears, so there are always two ways to go. The page also says that every [simple polygon](wiki:Simple_polygon) with four or more corners has at least two ears; the test checked 1,500 randomly made simple polygons and found at least two in every one of them, and checked all successive triples of convex polygons up to 40 sides. See the [two ears theorem](wiki:Two_ears_theorem) for the general reason.

## Why the whole area survives

Dropping a corner that lies on the straight side between its neighbours changes nothing about the region. In coordinates, the area is the [shoelace formula](wiki:Shoelace_formula) `&frac12; |&sum; (x<sub>i</sub> y<sub>i+1</sub> &minus; x<sub>i+1</sub> y<sub>i</sub>)|`, and a point inserted in the middle of a side adds two terms that cancel. The test tried both removal choices at every corner of polygons with 4 to 12 sides: all 144 cases kept convexity, lost one corner and kept the area. Starting from 4 to 20 sides, repeated shearing reached exactly three corners every time with the original area intact.

## The page's claims, and the applet's little quirks

The page quotes the [Wallace–Bolyai–Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem): any two polygons of equal area can be cut into matching pieces. That is a known theorem, not something this test tries to prove; the applet gives a different construction, not a dissection. The test did confirm the "no further reduction" claim for a non-degenerate triangle: along any shear line the relevant cross product is twice the triangle's area and never reaches zero. For a collapsed, collinear triangle it can, because the applet calls three points collinear whenever `|cross| &lt; 50` board units squared.

The applet's spinner starts at 7 and runs from 3 to 40, and its Java `ZoomIn` method divides by 1.2 while `ZoomOut` multiplies: the two buttons call those methods crosswise, so the labels still describe what you see. A second transcription of the bytecode's reset, shear, collinearity test and zoom was compared with this port on 6,000 positions; every corner, every polygon size and the exact removal positions agreed. The zoom buttons change the drawn size, so they change the board-area number; only shearing preserves area.

:::tip
Try setting Start with to 40, zoom out once for room, then shear corner V0 again and again: watch the little dots stay on the sides while the number of blue corners falls to three.
:::
