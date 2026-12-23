---
game: "Drag the triangle corners or slide `M` and `N` to spin the line through the circle's center `O`, and watch the green angle at `O` match the green angle at `A`. There is nothing to win or lose."
howToPlay: Drag any coloured dot, or focus it and use the arrow keys. Tick the boxes to show the premises, equal angles, hint lines, or names, or press Reset to start again.
---

Let `O` be the [circumcenter](wiki:Circumcircle) of triangle `ABC`, and draw any line through `O` meeting sides `AB` and `AC` at `M` and `N`. Mark the midpoints `R` of `BN` and `S` of `CM`. No matter how you reshape the triangle or rotate the line through `O`, the angle `&ang;ROS` matches `&ang;BAC`.

## Scaling by 2 from B and C

Draw the two diameters `BB<sub>t</sub>` and `CC<sub>t</sub>` of the circumcircle (tick **hint** to see them). A [homothety](wiki:Homothety) centered at `B` with scale factor `2` sends `O` to `B<sub>t</sub>` and sends the midpoint `R` of `BN` to `N`. Therefore `OR` is parallel to `NB<sub>t</sub>` and half as long:

> `R &minus; O = &frac12;(N &minus; B<sub>t</sub>)` &nbsp; and &nbsp; `S &minus; O = &frac12;(M &minus; C<sub>t</sub>)`

The same scaling centered at `C` sends `O` to `C<sub>t</sub>` and `S` to `M`, so `OS` is parallel to `MC<sub>t</sub>`. (Note: the original cut-the-knot page's opening sentence accidentally swapped the letters `S` and `R`, writing "midpoints of `BN` and `CM`", while both the applet and the page's own proof use `R` on `BN` and `S` on `CM`.)

## Why K always lies on the circumcircle

Let `K` be the intersection of lines `NB<sub>t</sub>` and `MC<sub>t</sub>` (the original page's proof text briefly omitted the `N` in `NB<sub>t</sub>`). Look at the hexagon `A &minus; B &minus; B<sub>t</sub> &minus; K &minus; C<sub>t</sub> &minus; C`: its three pairs of opposite sides meet at:

> `AB &cap; KC<sub>t</sub> = M`, &nbsp; `BB<sub>t</sub> &cap; C<sub>t</sub>C = O`, &nbsp; `B<sub>t</sub>K &cap; CA = N`

Because `M`, `O`, and `N` are collinear by construction, the converse of [Pascal's theorem](wiki:Pascal%27s_theorem) forces `K` to lie on the circumcircle of `ABC` every single time.

## Chasing the inscribed angle

Since `OR &parallel; KB<sub>t</sub>` and `OS &parallel; KC<sub>t</sub>`, the angle between lines `OR` and `OS` equals the [inscribed angle](wiki:Inscribed_angle) `&ang;B<sub>t</sub>KC<sub>t</sub>`. Because `B<sub>t</sub>C<sub>t</sub>` is the reflection of chord `BC` across `O`, both chords subtend the same arc size, so the inscribed angle at `K` matches `&ang;BAC`. Equivalently, when `M` and `N` lie on segments `AB` and `AC` (so `&ang;BAC &lt; 90&deg;`), `&ang;BOC = 2&ang;BAC` and `&ang;BOR + &ang;COS = &ang;BAC`, giving:

> `&ang;ROS = &ang;BOC &minus; (&ang;BOR + &ang;COS) = 2&ang;BAC &minus; &ang;BAC = &ang;BAC`

If you drag `A` so that `&ang;BAC &gt; 90&deg;`, or slide `M` or `N` past `A` onto an extended side, `K` still stays on the circumcircle and lines `OR` and `OS` still meet at angle `&ang;BAC`, though the ray angle `&ang;ROS` flips to the supplement `180&deg; &minus; &ang;BAC`.

:::tip
Tick **hint** and drag `M` up and down along `AB`: watch `K` glide smoothly around the circumcircle without ever leaving it.
:::
