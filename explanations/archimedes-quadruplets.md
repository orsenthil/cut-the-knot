---
whatItShows: A big half-circle holding two smaller ones, with four little circles tucked against its arc.
howToPlay: Drag the three dots along the bottom line, or focus a dot and use the arrow keys. Press a button to move the middle dot or start again.
---

Move the middle dot and every circle changes size. Yet the four small circles always have exactly the same radius and area as the two dashed twin circles. Why must that be true?

## Three semicircles

The big semicircle has diameter `AB`, and the two small ones have diameters `AC` and `CB`. Write their radii as `r1` and `r2`. Then the [radius](wiki:Circle) of the big one is

> `r = r1 + r2`

Book of Lemmas, Proposition 5, gives the common radius of [Archimedes'](wiki:Archimedes) two twin circles:

> `t = r1 &times; r2 / (r1 + r2)`

## Power's four circles

Let `O` be the centre of the big semicircle, and `D` the top of the left small one. The horizontal step from `O` to `O1` is `r2` and the vertical step is `r1`, so the [Pythagorean theorem](wiki:Pythagorean_theorem) gives

> `OD&sup2; = r1&sup2; + r2&sup2;`

Two circles of radius `x` touch the line `OD` at `D` and touch the big arc at `K`. Their centres are `x` from `D` at right angles to `OD`, so

> `OL&sup2; = x&sup2; + OD&sup2; = x&sup2; + r1&sup2; + r2&sup2;`

Because each circle is [tangent](wiki:Tangent) inside the big one, `OL = r &minus; x`. Squaring and cancelling `x&sup2;` leaves `2x(r1 + r2) = 2r1r2`, so

> `x = r1 &times; r2 / (r1 + r2) = t`

The same construction at `E` gives two more. The logic test checks this at a thousand positions of `C` and a thousand random drags, including that every circle really touches its line at `D` or `E` and its dot `K` lies on the big arc.

## Equal areas

A circle's [area](wiki:Area) depends only on its radius. Since `x = t`, each of Power's four circles has area `&pi;x&sup2;`, exactly the area of either twin; all four together cover `4&pi;x&sup2;`. The radius is largest when `C` is halfway along `AB`, where `x = r/4`, and tends to zero as `C` approaches an end.

## About the original

The Java applet drew the same three semicircles and four small circles, with a checkbox for the point names; its "about" text was a leftover from a polygon applet. The cut-the-knot article it came from now shows a GeoGebra figure rather than the Java program, so this port cites that article, which states and proves the equal-radius claim exactly. One applet detail is deliberately not copied: its helper circle was built with radius `|AB| = 2r` while the drawn arc has radius `r`, making its four circles half the stated size and its tangency dots miss the arc. Here the article's algebra is followed. Its unused `TangentPoint` and `Other` methods are harmless leftovers.

:::tip
Press **C in the middle**, then drag `C` close to `A`. Watch the four circles shrink together with the twins, while the two radius numbers in the status line stay equal.
:::
