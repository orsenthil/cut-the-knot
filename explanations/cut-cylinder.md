---
game: This shows the shape you get where a flat sheet cuts through a cylinder.
howToPlay: Drag the dots or slide the controls to tilt and move the sheet. Press a shape button for a ready-made cut.
---

A flat sheet can meet a round [cylinder](wiki:Cylinder) in a surprising small set of curves. No matter how you tilt or slide it, you only ever see one of three kinds of cut.

## What the page claims

The original page says: *“The possible sections are circles, ellipses, and parallel lines that may coalesce.”* The logic test checks this over every whole-degree tilt and every whole-unit position, plus thousands of other settings: it holds. Two details the sentence leaves out: a sheet completely past the cylinder gives no cut at all, and an oval can be trimmed short by the cylinder's flat ends.

> `tilt = 0&deg; &rarr; circle`
> `0&deg; &lt; tilt &lt; 90&deg; &rarr; ellipse`
> `tilt = 90&deg; &rarr; two parallel lines, or one when the sheet just touches`

## Why those are the only shapes

Put the cylinder's axis along `x` and let its round side be `y&sup2; + z&sup2; = 6&sup2;`. A [plane](wiki:Plane_(geometry)) whose normal leans by `&beta;` from the axis, at distance `d` from the centre, meets it where

> `(u cos&beta; + d sin&beta;)&sup2; + v&sup2; = 6&sup2;`

Here `u` and `v` are coordinates inside the sheet. For `&beta; &lt; 90&deg;` this is a stretched circle: an [ellipse](wiki:Ellipse) with half-widths `6/cos&beta;` and `6`. At `&beta; = 0` the two half-widths are both 6, a [circle](wiki:Circle). At `&beta; = 90&deg;` the `u` term drops out and `v = &plusmn;&radic;(6&sup2; &minus; d&sup2;)`: two lines running along the axis. Their gap shrinks to zero when `|d| = 6`, so the two lines become one — the coalescence the page mentions.

## What changed from the Java applet

The applet drew a Java 3D cylinder of radius 6 and height 18 and a square sheet of side 20; you rotated, slid and zoomed them with the mouse. Its radio buttons chose *separate* or *combined* motion and a *transparent* or *opaque* sheet. This port keeps those two choices and the cylinder's size, but trades the 3D mouse gestures for a side view, a face-on view, two draggable dots and sliders. In the flat view, “combined” only changes the label: the picture already shows the sheet's position relative to the cylinder, which is all that decides the cut. The applet never named the curve; the names here come from its page.

:::tip
Press Two lines, then slide the sheet slowly outward. Watch the two lines move together and become one at Just touching.
:::
