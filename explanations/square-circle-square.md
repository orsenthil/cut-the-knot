---
game: "A small square turns inside a circle that sits snugly in a big square: can you tell how big the small square is next to the big one?"
howToPlay: Move the slider or drag the dot to turn the small square, or focus the dot and use the arrow keys.
---

A circle is inscribed in a square, and a second square is inscribed in the circle. How do the areas and the sides of the two squares compare? Turning the small square gives the answer away.

## One and the same square

Call the circle's radius `R`. The big square around it has side `A = 2R`. A [square inscribed](wiki:Inscribed_figure) in the circle has its four corners a quarter turn apart, so its diagonal is a diameter, `2R`, and its side is `a = R&radic;2`. That holds however it is placed. Turning it moves the corners but changes neither its size nor its shape: all these squares are [congruent](wiki:Congruence_(geometry)). So we may turn it to whichever position is easiest to read.

## Socrates' diagram

Turn it by 45&deg;, in either direction, and its corners land on the midpoints of the big square's sides. The circle has done its job and can go. The two lines joining opposite midpoints now cut the big square into eight equal right triangles, and the small square is made of four of them. With `S` for the big area and `s` for the small one:

> `S = 2s`

This is the figure in Plato's dialogue [Meno](wiki:Meno), where Socrates leads a boy who has never studied geometry to see how to double a square. Doubling the side makes four times the area; the square on the diagonal makes exactly twice.

## The sides

The side of a square is the square root of its area. Halving the area therefore divides the side by the [square root of 2](wiki:Square_root_of_2):

> `A = a&radic;2`, about `1.414 a`

The cut-the-knot page claims all of this, and the logic test confirms it: the same size at thousands of angles, corners on the midpoints at +45&deg; and &minus;45&deg;, area ratio 2 and side ratio `&radic;2`. A circle drawn inside the small square would in turn have half the area of the first circle; the page calls that a sister problem, and [Circle Square Circle](../circle-square-circle/) draws it.

## What the picture does

As in the original applet, the angle runs from 0&deg; to 45&deg; in whole degrees, the circle fades as the square turns, and the two midpoint lines appear only at 45&deg;. The applet turned the square one way only; turning the other way gives the mirror image. Dragging the corner and the buttons are additions to its single scroll bar.

:::tip
Stop at 45&deg; and count the triangles inside the small square, then the ones outside it.
:::
