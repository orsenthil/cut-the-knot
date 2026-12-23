---
game: "This is a picture, not a game: move the points and watch a new point Q land on the same straight line as A and P."
howToPlay: Drag any coloured point, or focus it and press the arrow keys (Shift for bigger steps). Press the Show buttons for extra lines and circles, and Reset to start again.
---

A triangle, a parallel segment, two circles, and a point that refuses to leave a straight line. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PoPCollinearity.shtml) still embeds the same Java applet this port follows: two copies of it, one with names hidden and one with names shown. The text and the four checkboxes have not changed. This port follows the second applet, whose names start switched on. Drag any point and the construction is rebuilt exactly as the applet builds it.

## What the picture builds

Start with `D` on `AB` and `E` on `AC` at the same fraction from `A`. Then `DE` is parallel to `BC`, so `AD/AB = AE/AC`. Put `P` anywhere free. The lines `BP` and `CP` cut `DE` at `F` and `G`. Two [circumcircles](wiki:Circumcircle) through `P, D, G` and `P, F, E` meet again at `Q`; their other cuts with `AB` and `AC` are `M` and `N`. The claim is that `A`, `P` and `Q` are [collinear](wiki:Collinearity). The logic test checked 8,000 random pictures: the exact construction's largest distance from `Q` to line `AP`, measured against the picture's scale, was about `1.2e-8` board units.

## Why the line appears

The page's proof uses [power of a point](wiki:Power_of_a_point). If `A, P, Q` were one line, the secants through `A` would give `AD &times; AM = AP &times; AQ = AE &times; AN`. The page proves the outer equality by showing that `B, C, M, N, P` lie on one circle, which gives `AB &times; AM = AC &times; AN`, and then divides by the parallel-segment ratio. The test confirmed both product equalities and both concyclicity claims over thousands of pictures, with the exact construction agreeing to about `1e-8` in relative error.

## Where the applet is quirkier than the page

The page says `P` may be anywhere except on the lines `BC` and `DE`. Those two lines really do stop the construction, and placing `P` on `AB` or `AC` still works. But the applet's `GeoSDoub` calls two circles with centres less than one pixel apart in both directions "the same circle" and returns the first centre twice. For `P` within about three board units of `A`, that branch makes `Q` the centre of one circle instead of the true second crossing, and `A, P, Q` miss their line by up to about one per cent. The page's claim is therefore slightly too broad for the applet's own pixel-scale test; the test asserts the failure explicitly rather than hiding it. Two smaller faithful quirks: the applet copies one dragged rider's fraction onto the other, keeping `DE` parallel, and it uses the average of three distances as a circle's radius, so near-tangent cuts can move `M` or `N` by a few tenths of a per cent and make the product equalities drift a little.

:::tip
Try dragging P just above triangle ADE: the line through A, P and Q stays straight. Then slide P to within a pixel or two of A and press Statement to see the applet's one-pixel branch break that line.
:::
