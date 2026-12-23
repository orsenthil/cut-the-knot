---
game: Watch two circles find the point that splits a segment into equal pieces; there is nothing to win or lose.
howToPlay: Drag A or B (or focus one and use the arrow keys, Shift for bigger steps). Change N and tick Show names or Show hint to see what the circles do.
---

A [segment](wiki:Line_segment) and two circles are enough to cut it into N equal parts, with no measuring ruler. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PythagoreanSegmentDivision.shtml) still embeds this applet (once with Show=0 and once with Show=1) and still prints the whole argument, so the construction below was checked against the applet's bytecode and that text.

## The two circles

Start with AB and put C on the same line so that `AC = N·AB`. Draw the [circle](wiki:Circle) A(B), centred at A through B, and the circle on AC as diameter, centred at O with radius `AC/2`. They cross at E above the line and D below it. Because E sits on the diameter circle, the angle AEC is a [right angle](wiki:Thales%27_theorem) at E. P is the point directly below E on the line, so APE is right at P too.

## Two matching triangles

Triangles AEC and APE are both right and share the angle at A, so they are [similar](wiki:Similar_triangles). Matching sides therefore give

> `AP / AE = AE / AC = EP / EC`.

The logic test measured all three ratios for every N from 2 to 20 on more than 2,000 positions (a lattice sweep plus 2,200 seeded random pairs of points): each ratio was exactly `1/N`, and both right angles were zero to within rounding.

## One N-th of the segment

E lies on the circle A(B), so `AE = AB`, and C was placed so that `AC = N·AB = N·AE`. Substitute into the proportion:

> `AP = AE² / AC = AE / N = AB / N`.

The page's formula is correct wherever the circles really cross. For `N = 2` the diameter circle is centred at B, and P is the midpoint of AB &mdash; the familiar way to bisect a segment, which the page calls the case this construction generalizes. The test also checked the applet's own dots: they mark `2·AB, 3·AB, …, N·AB` from A, so A, B and the dots make N equal steps ending at C.

## Two cases the page does not mention

First, the applet's circle-intersection routine returns the first centre twice when the two centres are within one pixel in both coordinates. Here that means `N·AB/2 ≤ 1`: then `E = D = P = A` and `AP = 0`, not `AB/N`. Second, dragging A to the right of B leaves B on the left while C is still placed to the right of A; the identity `AP = AB/N` still holds, but B is no longer one of the equal steps along AC. The math test asserts both corrected statements instead of the page's unqualified "always". Two faithful details: D is drawn but only A, B, C, P and E get names, and Reset is an addition (the applet only reallocates its dot array when N changes). The [Pythagorean theorem](wiki:Pythagorean_theorem) is the source of the applet's name and of Maor's book cited on the page, but this construction needs only similar triangles.

:::tip
Set N to 2 and drag A left and right: P is always the midpoint of AB. Then drag A past B and watch the dots stop describing the steps from A to C.
:::
