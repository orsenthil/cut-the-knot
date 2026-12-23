---
game: "This is a picture, not a game: a four-sided shape has one circle touching all its sides and another circle through all its corners."
howToPlay: Drag the point A around the outside circle, or focus it and use the arrow keys. Move the slider to shift the inside circle, tick the boxes for names or diagonals, and press Start to watch A travel.
---

Two circles can be placed so that a four-sided shape fits exactly between them: its corners sit on the outer circle and its sides just touch the inner one. Move the first corner and the whole shape moves with it, but the size of the inner circle cannot change.

## A shape with two circles

A four-sided shape with an [incircle](wiki:Incircle) that touches every side and a [circumcircle](wiki:Circumcircle) through every corner is called a [bicentric quadrilateral](wiki:Bicentric_quadrilateral). Here the inner circle is chosen first; the applet then draws a tangent from a corner, meets the outer circle again, and repeats.

## Fuss' relation

Let `R` be the outer radius, `r` the inner radius and `d` the distance between the two centres. The page's claim is exactly

> `1/(R &minus; d)&sup2; + 1/(R + d)&sup2; = 1/r&sup2;.`

Equivalently, `r&sup2; = (R&sup2; &minus; d&sup2;)&sup2; / (2(R&sup2; + d&sup2;))`, which is how the applet chooses `r` for each slider position. The logic test checks the claim for every whole-number slider position from `0` to `(int)(0.8R)` and every whole degree of A; it holds in all of them, to within a billionth.

## Why the shape closes

Starting from any point A on the outer circle, four tangents bring you back to A: this is [Poncelet's porism](wiki:Poncelet_porism) for quadrilaterals. The logic test follows all four tangents for thousands of positions and measures the gap back at A; it is smaller than a millionth of a drawing unit. It also finds that the crossing P of the two diagonal lines of the touching points stays put while A moves: P is on the line between the centres, `2dR&sup2;/(R&sup2; + d&sup2;)` from the outer centre.

## Two small differences from the old applet

The old helper for meeting a line and a circle gives up when the tangent is shorter than one screen pixel, which happens for some corner positions when the centres are far apart. This port solves the same equation directly, so the picture keeps drawing there. The applet also starts A at a random spot; this page starts at a fixed spot so that a player sees the same picture each time. Both constructions were transcribed from the bytecode and compared on more than a hundred thousand configurations; wherever the old helper runs, the two agree.

:::tip
Set the gap to zero: the circles become concentric and the four-sided shape becomes a square. Then push the slider to the right and watch the shape lean over.
:::
