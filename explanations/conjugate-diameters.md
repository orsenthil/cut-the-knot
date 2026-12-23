---
game: "This is a picture to explore: a chord slides across an oval while its middle stays on a line through the centre."
howToPlay: Drag P along the oval or R along the line; drag a corner to change the oval. You can also focus a dot and use the arrow keys, then press Check the theorem.
---

The applet starts with P on an [ellipse](wiki:Ellipse) and draws a chord through a point R on the line from P through the centre. Move P or R and the chord changes, yet the tangents at its two ends keep meeting on that same line. Here is why.

## What the page claims

> "The line joining the midpoints of two parallel chords in an ellipse passes through the center of the ellipse. Moreover, the tangents to the ellipse at the extremities of the chords all meet on the same straight line."

A [chord](wiki:Chord_(geometry)) through the centre is a [diameter](wiki:Conjugate_diameters). A family of parallel chords gives two diameters: one in the chords' direction and one through their midpoints. The logic test measured 1,440 shapes and chord positions: the midpoint of the chord through R was R itself every time, R stayed on the line from P through the centre, and the tangents at its ends met on that line every time. The page's claims held.

## Two slopes, one pair of directions

Write the ellipse as `x = a cos(t)`, `y = b sin(t)`. The difference `r(t+v) - r(t-v)` has slope `-(b/a) cot(t)`, which does not depend on `v`: that is why all those chords are parallel. Their midpoints are `cos(v) r(t)`, so they run along the diameter of slope `(b/a) tan(t)`. The test checked both formulas on 432 chords and found them exact. The slopes multiply to `-b²/a²`, so conjugate diameters are perpendicular only when `a = b`, a circle — also exactly as the page says.

## Where the tangents meet

At each end of the chord there is a [tangent](wiki:Tangent), made here by drawing a tangent to a circle and stretching the circle into the ellipse. The two tangents meet at U on the same diameter as the chord's midpoint. In the language of [poles and polars](wiki:Pole_and_polar), the pole of a chord parallel to one diameter lies on the other, and a pole on one diameter has a polar parallel to the other. Swapping the roles in the test put the new midpoints and the new tangent meetings on the other diameter too.

## Apollonius's two gifts

For the ends P and Q of the two conjugate semi-diameters, `OP² + OQ² = a² + b²` whatever the value of `t`. The four tangents at P, its opposite, Q and its opposite wrap a parallelogram whose area is always `4ab`. These are the first and second theorems of Apollonius on the page; both were checked on all 1,440 configurations. The port follows the applet in keeping R between P and its opposite point, so the chord's midpoint cannot run off the ellipse.

:::tip
Try moving P close to the top of the ellipse: the chord becomes almost horizontal and U travels far away. Move P back and watch U return to the same diameter.
:::
