---
game: Move the top corner of a right triangle and watch two curved, moon-shaped regions change; there is nothing to win or lose.
howToPlay: Drag point C, or focus it and press the arrow keys (Shift for bigger steps). Press Make lunes equal or Reset, and tick or untick Shade the lunes.
---

Two curved crescents change shape as you drag C, yet their total area never changes: it is exactly the area of the triangle. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PythagoreanLune.shtml) now shows a GeoGebra figure; a 2007 archive still embeds the Java applet `CODE="PythagoreanLune" WIDTH=500 HEIGHT=400`, so this port follows the applet's bytecode and the page's unchanged text.

## The picture the applet draws

A and B are the ends of a horizontal diameter of a circle of radius `r = min(width, height)/3`. C starts `60&deg;` around that circle and is the only draggable point; it is projected straight back onto the circle after every move. Because C lies on the diameter's circle, [Thales' theorem](wiki:Thales%27_theorem) makes angle ACB a right angle. Three half-discs are drawn on AB, BC and CA: the applet computes a signed start angle for each and then overwrites its sweep with `&pi;`, so every arc is a half-circle. While `|C.x - (A.x + B.x)/2| &lt; 1` it also draws a short extra line from C to the centre of the AB half-disc; that one-pixel quirk is kept here. The Java applet has no buttons, labels or messages at all, so Make lunes equal, Reset and the shading box are presentation aids added here.

## Why the half-discs add up

The page recalls that circle areas are in the same ratio as the squares of their radii, and uses Euclid VI.31. A half-disc on a side of length `s` has area `&pi;s&sup2;/8`, so for the right triangle at C the [Pythagorean theorem](wiki:Pythagorean_theorem) gives

> `&pi;BC&sup2;/8 + &pi;CA&sup2;/8 = &pi;AB&sup2;/8`

The logic test verified this identity on 5,656 positions of C (a lattice sweep plus deterministic random points), with worst relative error below `1e-12`.

## Where the lunes come from

The big half-disc on AB passes through C and covers two circular segments inside the triangle. Removing those common pieces from both sides of the equation above leaves the two blue [lunes](wiki:Lune_(mathematics)) on one side and the triangle on the other. A segment cut from the AB half-disc by a chord of length `s` has area `(r&sup2;/2)(&phi; - sin &phi;)` with `&phi; = 2 asin(s/AB)`; subtracting the two segments from the leg half-discs gives the two lunes directly. Over the same 5,656 positions their sum matched the triangle with worst scaled error below `1e-10`, so the page's headline claim holds.

## The isosceles case

When C sits directly above or below the circle's centre the legs BC and CA are equal: the two lunes are equal too, and each is half the triangle. Away from that vertical line the lunes differ. [Hippocrates](wiki:Hippocrates) used this special case for his quadrature; the general unequal case is known as the Lunes of Alhazen. The page's second construction is checked as well: with legs `a` and base `a&radic;2`, each small segment is `&pi;a&sup2;/8 - a&sup2;/4` and the third segment drawn on the base is `&pi;a&sup2;/4 - a&sup2;/2`, exactly twice that; the remaining lune is `a&sup2;/4`, half the triangle.

:::tip
Try dragging C close to A or B and watch one lune shrink to almost nothing while the other grows; then press Make lunes equal and see the two halves match.
:::
