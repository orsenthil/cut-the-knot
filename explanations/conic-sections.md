---
game: This shows the shape you get when a flat sheet cuts through a double cone.
howToPlay: "Drag the dot on the tilt arc or slide the dot on the cone's middle line. You can also use the sliders or press a shape button."
---

A tilted sheet can cut a [cone](wiki:Cone_(geometry)) in several different curves. The surprise is that only two angles decide which one you get, and that the cut through the vertex is a smaller, sharper version of the same answer.

## The two angles on the page

The original applet's page calls them `&alpha;`, the angle a line on the cone makes with its base, and `&beta;`, the angle the cutting [plane](wiki:Plane_(geometry)) makes with that base. Both are acute; `&beta;` may be zero. In the applet's own geometry the cone has radius `6` and height `12`, so `tan(&alpha;) = 12/6 = 2` and `&alpha; &asymp; 63.435&deg;`. This port keeps that cone and moves only the plane, so the tilt arc covers `0&deg; &le; &beta; &le; 80&deg;` and crosses `&alpha;`.

The page's claim, checked in the logic test over every whole degree and many random ones, is:

<div class="claim"><code>&beta; &lt; &alpha; &rarr; ellipse (or a point at the vertex)</code><br>
  <code>&beta; = &alpha; &rarr; parabola (or one line at the vertex)</code><br>
  <code>&beta; &gt; &alpha; &rarr; hyperbola (or two lines at the vertex)</code><br>
  <code>&beta; = 0 &rarr; the ellipse is a circle</code></div>

These are the four [conic sections](wiki:Conic_section) named on the page. Every one of the claims holds for the acute angles the applet allows.

## Why the comparison works

Put the cone's vertex at the origin and its axis along `x`. A double cone of radius `6` and height `12` is `y&sup2; + z&sup2; = m&sup2; x&sup2;` with `m = 6/12 = cot(&alpha;)`. A plane tilted by `&beta;` is `x &minus; y tan(&beta;) = d`, where `d` is where it crosses the axis. Using coordinates `(u, v)` inside the plane turns the cut into

> `A u&sup2; + B u + C + v&sup2; = 0`
> `A = cos&sup2;(&beta;) &minus; m&sup2; sin&sup2;(&beta;)`

The sign of `A` alone decides the shape: it is positive exactly when `tan(&beta;) &lt; 1/m = tan(&alpha;)`. Positive gives an [ellipse](wiki:Ellipse), zero gives a [parabola](wiki:Parabola), negative gives a [hyperbola](wiki:Hyperbola). At `&beta; = 0` the two half-widths of the ellipse are both `|d| m`, so it is a [circle](wiki:Circle), just as the page says.

## What happens at the vertex

When the plane passes through the vertex, `d = 0` and the whole curve shrinks onto that point. The logic test checks the three cases: a point when `&beta; &lt; &alpha;`, one line when `&beta; = &alpha;` (the plane lies along a generator), and a pair of lines when `&beta; &gt; &alpha;`. Move the plane dot onto the black vertex to see them; move it away again and the curve opens out.

## What changed from the Java applet

The original was a Java 3D scene: you rotated, slid and zoomed a finite cone and a square translucent plane with the mouse, with radio buttons for *separate* or *combined* motion and *transparent* or *opaque* plane. It never named the curve. This port shows the same geometry as a flat side view plus the cut seen face-on, with two draggable dots and sliders in place of the mouse gestures; the two radio choices are the two toggle buttons. The cone keeps the applet's `6` by `12` shape, so the angle comparison above is the page's, not a new rule.

:::tip
Try Circle, then Ellipse, then Parabola and Hyperbola in that order. Watch what happens as the tilt passes the generator angle, then press Through the vertex.
:::
