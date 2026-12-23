---
game: A circle is built from thin rings, and peeling them flat turns the circle into a triangle; there is nothing to win or lose.
howToPlay: Move the peel slider or drag the blue handle along the bottom track (arrow keys work too). Change the ring count, thickness, gap and colours to see how the picture changes.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RABH.shtml) still embeds the Java applet this port follows, with the same 25 rings, thickness 2 and gap 2. Rabbi Abraham bar Hiyya's idea is to stop thinking of a disk as filled and think of it as many thin rings, like layers of an onion. Peel them, straighten them, and they stack into a shape whose size is easy to measure. The applet used a scrollbar; here the same scrollbar value is set by a slider and by the drag handle on the track, and the added Reset button restores the page's starting values.

## Rings become a triangle

Each ring has circumference `2πr`. When it lies flat it is a horizontal line of just that length. The applet spaces the rings evenly, so the flat lines sit one above another: the shortest at the top, the longest at the bottom. Their tips trace a triangle with base `L = 2πR` and height `R`, giving `A = ½LR = πR²`. The logic test checked this identity for every radius from 1 to 2000 and found no error beyond rounding. It also checked the finite drawing honestly: with `N` rings whose centres are spaced by `T+Gap`, the drawn lines add up to `(N+1)/N` times the triangle's [area](wiki:Area), not exactly that area. The page's formula is the ideal [limit](wiki:Limit_(mathematics)) as the rings get thinner, and this port keeps the applet's finite stripes.

## A curl that keeps its length

In between "circle" and "straight line", the applet draws a straight middle piece of length `C · coef`, where `coef` runs through `0.1, 0.25, 0.4, 0.6, 0.8`, and two curled ends turning through `120°, 90°, 80°, 70°, 25°`. The two arcs share what is left of the ring's [circumference](wiki:Circumference), so the total length never changes: straight part plus two arcs is always `C`. The logic test checked this for every circumference from 20 to 3000 at all five stages, and compared every drawn circle, line and arc with a second reading of the applet's bytecode across the whole option space (10–30 rings, thickness 1–5, gap 0–3, every peel position and both colour modes).

One faithful quirk: with many rings the applet's grey swatches climb past Java's 0–255 colour limit, where Java would have thrown an error. This port clamps them to white instead, so the inner rings keep their original pale look. Its Java info string also still calls the applet "Pythagorean Theorem, Proof #36", a leftover from a sibling applet; the page's circle-area puzzle is the one followed here. All the geometry — the tables, the layer radii and the scrollbar's `6·N+5` maximum — is unchanged.

## A map that preserves area

The page also proves the formula by mapping the triangle onto the disk with `u = y·sin(x/y)`, `v = y·cos(x/y)`. Its [Jacobian](wiki:Jacobian_matrix_and_determinant) is `cos²(x/y) + sin²(x/y) = 1`, so the map keeps area: the triangle and the disk have the same size. Two small slips in the printed working are worth naming. The partial with respect to `y` is printed as `sin(x/y) − y·cos(x/y)`, but the derivative is `sin(x/y) − (x/y)·cos(x/y)`; happily the same symbol appears in the other partial, so the printed determinant still works out to 1. And with the page's stated convention `r = −y` and `φ = x/r`, the second coordinate should be `−y·cos(x/y)`; the sign reverses the orientation but leaves the area unchanged. The logic test checks all three versions.

:::tip
Try 10 rings, unroll them all, and then change Gap from 0 to 3. Why does the triangle keep its height even as the stripes spread apart?
:::
