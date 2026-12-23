---
game: Watch the colored shapes slide to show how the squares on the two short sides of a right triangle fit the square on the long side; there is no score or winner.
howToPlay: Press Move again and again. Drag A, B or C, or focus one and use the arrow keys (Shift for bigger steps); tick Names for labels, and Reset for the first picture.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PyhtI47PWW.shtml) still embeds this Java applet. It calls the picture Proof 69, says the proof rests on a [shear transformation](wiki:Shear_matrix) (Euclid I.35), and tells visitors to keep pressing Move. The port follows that advice: Move shears the two leg squares into parallelograms, then into the two rectangles inside the hypotenuse square, then back out again. The logic test checks each of those claims rather than just repeating them.

## A shear keeps the area

Euclid I.35 says that [parallelograms](wiki:Parallelogram) on the same base and between the same parallels have equal [area](wiki:Area). Each colored shape here keeps the leg it stands on as its base, and its far edge slides along a fixed parallel line. Push a corner over and the shape leans further, but the base and the distance to that line never change. So the square on a leg, the leaning parallelogram and the rectangle at the end all have the same area. The logic test measured all three shapes on 2,000 different triangles; the largest relative difference was below `1e-9`.

## The two rectangles fill the big square

Write the two legs as `a` and `b` and the long side as `c`. The first slide turns the `a`-square and `b`-square into parallelograms of areas `a²` and `b²`. The second slide turns them into two rectangles whose combined area is `c²`. Since no slide changed an area,

> `a² + b² = c²`.

That is the [Pythagorean theorem](wiki:Pythagorean_theorem), proved by sliding pieces rather than by calculating them. The test checked the equality for all 2,000 sampled triangles, and checked separately that the two rectangles really cover the hypotenuse square: their areas add to exactly `c²`.

## What the points are allowed to do

A and B start on a horizontal line at `width/3.8` and `width - width/3.8`, with the angle at A set to 30°. Dragging A or B rebuilds C from that angle, so the angle at C stays a right angle. Dragging C is different: the applet pins C to the [circumcircle](wiki:Circumscribed_circle) of A, B and C, then measures the new angle at A. Both drags are reproduced here, including the applet's habit of swapping the names A and B if the triangle turns the wrong way. One faithful quirk: if the far edges of the two leg squares are nearly parallel, the applet's fixed parallel test returns no meeting point and the middle slide cannot be drawn; the status line then suggests Reset.

## Faithful details

The applet has only a *Show names* checkbox and a *Move* button; Move is switched off while its animation thread runs for 21 ticks and comes back on afterwards. It has no Reset, so the Reset here restores the opening picture and keeps your checkbox choice. The yellow shape sits on the leg BC, the pink one on AC, exactly as in the applet's two colored polygons. This is an illustration: there is no win or loss, and the picture counts as explored once you press Move, tick a box or move a point.

:::tip
Press Move twice to reach the rectangles, then drag C around its circle: the two rectangles keep filling the big square even as their sides change length.
:::
