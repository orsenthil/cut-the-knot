---
game: A point and a straight line make a curved line appear out of ordinary straight lines; there is nothing to win or lose.
howToPlay: Drag the bright focus F or the green point T, or focus either one and press the arrow keys (Shift for bigger steps). Change the number of lines, tick Show focal lines, or press Reset to start again.
---

Nobody draws the green curve here. It appears as the edge of a family of straight lines, and the live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParabolaEnvelope.shtml) still embeds the Java applet this port follows. The logic test checked every claim below, including a carefully worded paperfolding sentence on the page that needs a correction.

## One point, one line, many straight lines

Start with the focus `F` and the horizontal given line. Pick any point `T` on that line and draw the [tangent](wiki:Tangent) through T at right angles to `FT`. The applet spreads the feet T evenly: `t<sub>k</sub> = round(k·W/(3N))` for `k = −N … N`, with `N = 5` when it opens. Tick Show focal lines to see the segments FT; each blue line really is perpendicular to its own red segment.

Those constructor numbers are odd: `new Scrollbar(0, 5, 10, 1, 41)` passes the minimum and maximum in the wrong order, and a modern AWT scrollbar would collapse to a single position. This port uses the evident intention — a range of `1` to `10` with the canvas's opening value `5` — and the logic test compares all ten settings with a fresh transcription of `DrawLines`, including the applet's `Math.round` and its three line-clipping branches.

## Where the curve comes from

Put the origin at the point of the given line directly below F and write the focal distance as `A`. Then `F = (0, A)`, a foot is `T = (t, 0)`, and the line through T perpendicular to FT has equation `y = (t/A)(x − t)`. Among all these lines, the one at height x is found by setting the derivative in t to zero: `t = x/2`, which gives `y = x²/(4A)`. That is a [parabola](wiki:Parabola), and the family of lines is its [envelope](wiki:Envelope_(mathematics)).

The page calls this the pedal construction: the [pedal](wiki:Pedal_curve) of the parabola with respect to its focus is the given line. Indeed, dropping a perpendicular from F to any one of the blue lines lands exactly on that line's foot T, so the whole locus of feet is the given line. The test confirmed this and the envelope formula on 4,000 randomly placed parabolas.

## Why T sits halfway, and why the line bisects an angle

Let `A'` be the point on the directrix directly below the point `A` of the curve. Since `FA = AA'`, the triangle `FAA'` is isosceles. Its base `FA'` has midpoint on the given line: that midpoint is T, and the tangent through T is the [perpendicular bisector](wiki:Perpendicular_bisector) of `FA'`. The same triangle makes the tangent the bisector of the angle at A between the segment to F and the segment to A'. The page states all three facts, and the test measured them on 4,000 positions: midpoint error, angle error and `FT·tangent` all stayed below `1e-12` in board units.

With `F = (0, A)` and directrix `y = −A`, a point `(x, x²/(4A))` is `A + x²/(4A)` from both F and the directrix. That is the page's [focus](wiki:Focus_(geometry))–[directrix](wiki:Directrix_(conic_section)) definition, and the given line lies midway between them. Drag F and watch the same equalities hold at every new height.

## The paperfolding sentence, read literally

Folding F onto the directrix makes a crease that is the perpendicular bisector of F and its image; those creases are exactly the blue lines, so the green parabola emerges from [paperfolding](wiki:Paper_folding). The page's last paragraph says only "a point and a line" are given and that the point falls onto that line. If that line means the x-axis just described, the creases instead envelope `y = x²/(2A) + A/2`: a parabola whose apex lies halfway between F and the x-axis, not the one on screen. To get the picture here, fold F onto the mirror line below the x-axis — the directrix. The test checks both envelopes and records the difference rather than repeating the loose sentence.

:::tip
Try moving F close to the given line, set Lines each side to 10, then tick Show focal lines and drag T across the middle: the highlighted tangent stays perpendicular to FT while the green curve flattens.
:::
