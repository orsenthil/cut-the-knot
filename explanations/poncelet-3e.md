---
game: "Drag one corner of the triangle around the big circle and watch the little triangle made by the other circle's touch points; there is nothing to win or lose."
howToPlay: Drag A, or focus it and use the arrow keys (Shift for bigger steps). Move the slider, tick names, altitudes or medians, and press New triangle or Reset.
---

The surprise in this applet is that a triangle can move while some of its points refuse to move at all. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Poncelet3E.shtml) still embeds the same Java applet, twice, so the rules and options below come from the applet itself.

## The formula for the two circles

The page gives the distance `d` between the centres of the big circle `O(R)` and the smaller `I(r)` as

> `1/(d &minus; R) &minus; 1/(d + R) = 1/r`

Adding the fractions gives `2R/(d² &minus; R²) = 1/r`, so the claim is exactly `d² = R² + 2Rr`. The applet builds its second circle with `r = |(d² &minus; R²)/(2R)|`, so the page's signed equation holds whenever `d &gt; R`, the case of a genuine [excircle](wiki:Incircle_and_excircles_of_a_triangle). The logic test checked every whole-number slider position from 5 to 280: the formula holds to round-off for `d = 113…280`, but the applet's absolute value flips its sign for `d = 5…110`. That corner of the slider is not the configuration the page describes. The slider also starts at 200 and its upper limit is quietly changed to `2.5R = 280`, which is why this applet never shows its original maximum of 360.

## A continuum of triangles

Pick any point `A` on `O(R)` that lies outside the excircle. The two tangents from `A` to `I(r)` cut the big circle again at `B` and `C`. This is the [Poncelet porism](wiki:Poncelet%27s_porism) in a small case: once the two circles satisfy the formula, one such triangle gives a whole family of them. Dropping perpendiculars from `I` to `BC`, `CA` and `AB` gives the three touch points `K`, `L`, `M`. The test rebuilt the figure at 720 positions of `A` for every slider value and compared `B`, `C`, `K`, `L` and `M` against an independent tangent-length calculation; the two descriptions agree everywhere except within a pixel of tangency, where the Java's own one-pixel intersection tests give up.

## The fixed Euler line

All three touch points lie on the excircle, so `I` is the circumcentre of triangle `KLM`. Its [centroid](wiki:Centroid) is `G` and its [orthocenter](wiki:Orthocenter) is `H`. For any triangle, `H = 3G &minus; 2I`, so once `G` is fixed everything on the [Euler line](wiki:Euler_line) is fixed point by point. The test swept whole circles of triangles for five separations of the centres: `G`, `H` and the [nine-point centre](wiki:Nine-point_circle) each moved less than a millionth of a board unit. The page calls `KLM` the "intouch" triangle, but with an excircle its feet are more precisely extouch points; the construction is the same either way.

## Small faithful quirks

The applet starts `A` at a random angle between 180° and 240°; this port uses the middle of that range so the opening picture is repeatable, and New triangle repeats the random choice. Its names, altitudes and medians boxes all start unchecked even though the page passes a ShowNames parameter, so this port leaves them unchecked too. For `d = 111` or `112` the radius falls to one pixel or less and the Java draws nothing; when `A` slips inside the excircle it also skips the tangent step and leaves the old triangle on screen. Both are reproduced rather than hidden. Reset is the one addition: the original applet has no reset button.

:::tip
Try ticking altitudes and medians, then drag A all the way round: the dashed lines pivot, but their meeting points G and H never budge.
:::
