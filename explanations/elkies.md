---
whatItShows: A triangle with circles tucked inside it, one after another, and the seventh circle lands back on the first.
howToPlay: Drag a corner or the dot on the side, or focus a dot and use the arrow keys. Pick a pair of circles to colour, or show them all.
---

Drag the triangle about and the circles change size, but the chain never grows past six. That is the Six Circles Theorem, posed by Noam Elkies and proved by Jiro Fukuta.

## Companion incircles

Cut a [triangle](wiki:Triangle) from a corner to a point on the opposite side. You get two smaller triangles, each with its own [incircle](wiki:Incircle): these two are *companions*. Now cut again from the next corner along a [tangent](wiki:Tangent) to the circle you just drew, and take the new incircle. The applet draws the first circle and then six more.

## A rule every two circles obey

Let `r` be the big triangle's inradius, `r<sub>n</sub>` the radius of circle `n`, and `h<sub>n</sub>` the [altitude](wiki:Altitude_(triangle)) from corner `A<sub>n</sub>`. Demir's relation says

> `1/r<sub>n</sub> + 1/r<sub>n+1</sub> &minus; r/(r<sub>n</sub>r<sub>n+1</sub>) = 2/h<sub>n+2</sub>.`

Write `s` for the [semiperimeter](wiki:Semiperimeter). Since the triangle's area is both `rs` and `a<sub>n</sub>h<sub>n</sub>/2`, the right side can be rewritten with the sides. Combining three such equations gives

> `(r/r<sub>n</sub> &minus; 1)(r/r<sub>n+3</sub> &minus; 1) = tan&sup2;(a<sub>n</sub>/2).`

The logic test checks both equations at all six steps of hundreds of triangles; they hold.

## Why six is the end

Replace `n` by `n+3` in that last equation. The angle repeats every three corners, so the right side does not change:

> `(r/r<sub>n</sub> &minus; 1)(r/r<sub>n+3</sub> &minus; 1) = (r/r<sub>n+3</sub> &minus; 1)(r/r<sub>n+6</sub> &minus; 1).`

Because `r<sub>n+3</sub> &lt; r`, the common factor is not zero and can be cancelled: `r<sub>n</sub> = r<sub>n+6</sub>`. The chain of radii repeats after six. Our test also checks the stronger drawing fact: the seventh circle returns to the first one's centre and radius, so at most six distinct circles appear. A symmetric triangle can repeat earlier radii, but never more than six circles.

## This page, and one small change

The applet has six "Show pair #" choices and "Show all circles"; we use one radio group so choosing a pair takes effect straight away. Its unused `GetNextCircle` and `GetTouchingCircle` routines are not copied, as nothing calls them. The applet lets point P reach a corner, where one incircle shrinks to nothing; here P stops a hair inside the side so the picture is always defined. Both changes are to the controls, not to the theorem. There is no win or loss: exploring the picture finishes a play.

:::tip
Try **Pair 3**, then drag P close to A1: one circle in the pair becomes tiny while its companion stays large, yet the seventh circle still lands on the first.
:::
