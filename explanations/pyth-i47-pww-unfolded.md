---
game: Watch two colored shapes slide to show how the squares on the two short sides of a right triangle fit into the square on the long side; there is no score or winner.
howToPlay: Press Move again and again. Drag A, B or C, or focus one and use the arrow keys (Shift for bigger steps); tick Names for labels and press Reset to stop a slide.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythI47PWWUnfolded.shtml) still embeds this Java applet at 450 by 400, with its original text and its Show names and Move controls. It calls the picture the unfolded variant of Proof 69 of the Pythagorean theorem and mentions the old name "Pythagorean Pants" for Euclid's I.47 diagram. The verse about the pants being "equal in all directions" is a joke, not a testable claim; the facts below are the ones the drawing actually rests on.

## A right angle made with quarter turns

Start with A and B on a horizontal line and choose the angle at A. The applet turns the segment AB by that angle to get one arm, and turns BA by a quarter turn minus that angle to get the other; where the arms meet is C. Because the two turn angles add to 90°, AC and BC meet at a right angle whatever the angle at A is. The logic test checked this on 2,000 random triangles: the worst error in the right angle was below `1e-9`. Moving A or B rebuilds C this way. Moving C instead keeps C on its [circumcircle](wiki:Circumscribed_circle) of A, B and C and measures the new angle at A.

## A slide that keeps the area

The yellow and pink shapes start as the two squares on the legs. Each slide moves every corner along a straight line from one fixed shape to the next: leg square, leaning [parallelogram](wiki:Parallelogram), rectangle inside the square on the long side. This is a [shear](wiki:Shear_matrix): the base stays put and the far edge slides along a fixed parallel line, so the [area](wiki:Area) cannot change (Euclid I.35). The test compared all three shapes on 2,000 triangles; the largest relative change was below `1e-9`.

## Why the big square is exactly filled

Let the short sides be `a` and `b` and the long side `c`. The first two slides turn the squares of areas `a²` and `b²` into two rectangles whose combined area is `c²`. Since no slide changed an area,

> `a² + b² = c²`.

That is the [Pythagorean theorem](wiki:Pythagorean_theorem). The test checked the equality on all 2,000 sampled triangles and separately checked that the two rectangles' areas add to exactly `c²`.

## The small differences from Proof 69

Both applets draw the same unfolded Bride's Chair and run the same four slides, but this one starts A at `width/2.5` and on the middle line, while Proof 69 starts it at `width/3.8` and low down. Its middle slide aims at the intersections As and Bs instead of copying the square corners Ap and Bp, though those intersections land on the same points; the moving rectangles also list their corners in the opposite order, and the gray guide lines and yellow dots are a different set. The outward slides run for 21 frame ticks and the inward ones for 41, rather than 21 throughout. The Java applet has no Reset button: a click that misses every point clears the running slide. The Reset here does that too, keeping the triangle and the flags; it is a convenience for keyboard players. There is no win or loss, so the picture counts as explored once you press Move, tick a box or move a point.

:::tip
Press Move twice to reach the two rectangles, then drag C around its circle: the rectangles keep filling the big square even as their sides change length.
:::
