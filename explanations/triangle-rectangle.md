---
game: A triangle is cut into three pieces that slide and turn to fill a rectangle with exactly the same room inside. There is nothing to win or lose.
howToPlay: Drag the three dots (or focus one and use the arrow keys) to change the triangle, and drag inside it to move it. Tick *Colorful* to see the pieces and *hint* to see which parts are equal.
---

A triangle can be cut into three pieces that, after sliding and turning, make a [rectangle](wiki:Rectangle) of the same [area](wiki:Area). Two shapes that can be cut up and rebuilt into each other are called [equidecomposable](wiki:Dissection_problem). This page shows how, and why the usual area formula falls out of it.

## The cut

Call the corner at the top `C` and the other two `A` and `B`. Join the midpoints `Ma` of `AC` and `Mb` of `BC`. This *midline* is parallel to `AB` and half as long, and it halves the height. Drop perpendiculars to the midline from `A`, `B` and `C`, landing at `Ha`, `Hb` and `H`.

When `H` falls between `Ha` and `Hb`, the cap `C-Ma-Mb` is cut along `C-H` into two right triangles. Turning one half a turn about `Ma` sends `C` to `A` and `H` to `Ha`; turning the other about `Mb` sends `C` to `B`. Together with the trapezoid `A-Ma-Mb-B` that stays put, they fill the rectangle `A-Ha-Hb-B`.

When `H` lies outside, the cap is kept whole and turned about `Ma` (or `Mb`) instead, while a small right triangle at the far end of the trapezoid slides across by the vector from `B` to `A` (or from `A` to `B`). Colorful mode shows both versions; the applet picks one by itself as you drag.

## The area formula

The rectangle is as long as the base and half as tall as the triangle, so

> `Area of triangle = base &times; (altitude / 2)`

The cut-the-knot page notes that this is what the demonstration teaches, and the status line checks it for your triangle: the two areas it prints are always equal. The usual form `(base &times; altitude) / 2` is the same number written differently.

## Where the picture can fail

The page says the applet illustrates a simple fact, and the fact is true for every triangle. The *applet* is less perfect. It chooses which corner is `C` by its own rule, and for some obtuse triangles (about one random triangle in two hundred) that choice makes a piece stick out of the triangle, so the pieces no longer fill the rectangle (the status line then says so). The cut always works when the longest side is the base, because then both base angles are acute and the feet `Ha` and `Hb` fall inside the span of the triangle. The test for this page checked that the pieces then tile the rectangle exactly, on many thousands of random triangles, and that the applet keeps that choice.

Note also what the page itself says: this one example does not prove that *every* triangle and rectangle of equal areas are equidecomposable, although they are. And because every rectangle can be cut into a square, every triangle is equidecomposable with a square. The cuts used here are *dissections*: neighbouring pieces share their common edge, unlike the pieces in the [Banach-Tarski paradox](wiki:Banach%E2%80%93Tarski_paradox).

:::tip
Turn on Colorful and drag the apex `C` sideways until the plan changes: when the foot of the altitude leaves the midline's span, one piece stops being cut and starts to slide.
:::
