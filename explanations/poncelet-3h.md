---
game: "Slide the point A around the big circle to make triangles that just touch the small circle, and watch the little triangle's three special centres stay put; there is nothing to win or lose."
howToPlay: Drag A, or focus it and use the arrow keys (Shift for bigger steps). Move the slider to change the small circle, tick the display boxes, and press the check button to see what stays fixed.
---

Slide one point and a whole triangle of touching sides appears. Inside it sits a smaller triangle whose centre, middle point and corner-meeting point refuse to move. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Poncelet3H.shtml) still embeds the Java applet at 500 by 450 pixels; this port follows that applet's rules and numbers. Its sibling Poncelet3E instead uses an [excircle](https://en.wikipedia.org/wiki/Incircle_and_excircles_of_a_triangle) outside the big circle, with the distance `d &gt; R`; here the small circle is inside, with `d &lt; R`.

## Two circles, one formula

Let the big circle have radius `R = 150` and centre `O`. Put the small circle's centre `I` a distance `d` to the right. The applet sets its radius to

> `r = (R&sup2; &minus; d&sup2;) / (2R)`
> `1/(R &minus; d) + 1/(R + d) = 1/r`

These are the same statement, known as [Euler's formula](wiki:Euler%27s_formula_in_geometry) for two circles in [Poncelet's porism](wiki:Poncelet%27s_porism). The logic test checked the identity at all 143 slider positions (0 to 142) and checked the second line of the page's condition with an error below `1e-12`. From any starting point A on the big circle the two tangents to the small circle meet the big circle again at B and C, so ABC is both inside and just touching: the page's "continuum" of triangles is real. The test built 264 such triangles at eleven distances and found every side tangent to the small circle to within `1e-7` of the board's size.

## The triangle that will not move

The touch points of the three sides form the [intouch triangle](wiki:Incircle_and_excircles) KLM. Its corners lie on the small circle, so its circumcentre is the fixed point I. The applet averages K, L and M to get the [centroid](wiki:Centroid) G, and averages three crossing altitudes to get the [orthocenter](wiki:Orthocenter) H. For every triangle, `H = 3G &minus; 2I`, so the [Euler line](wiki:Euler_line) through those points is fixed for a fixed pair of circles. Halfway from I to H sits the [nine-point centre](wiki:Nine-point_circle): the test found the six side-midpoints and altitude feet all on its circle, of radius `r/2`, and found that G, H and that centre drift by less than `1e-6` pixels across 32 positions of A at eleven distances. A second transcription of the applet's bytecode agreed with this port at all 6,864 combinations of the 143 slider values and 48 angles.

## Where the picture has habits

The claim needs one small correction: at `d = 0` the circles are concentric, KLM is equilateral and `G = H = I`, so there is no single Euler line to be fixed; for every `d &gt; 0` the page's claim holds. The applet also treats two lines as parallel when their determinant is under one pixel, so a few nearly symmetric positions leave H undefined and undrawn — this port keeps that behaviour. Its projection routine returns the point itself when a line end is within `0.1` pixels. The original chose its starting A at random in the first quadrant; this port starts at a fixed angle so the picture is reproducible, and adds Reset and New triangle buttons to an applet that had only the slider and three checkboxes. Those checkboxes, including the page's `ShowNames=0` setting, all start unchecked.

:::tip
Try ticking names and altitudes, then drag A slowly past the top of the big circle: the little triangle turns inside out while G, H and the nine-point centre stay exactly where they were.
:::
