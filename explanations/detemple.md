---
game: "This is a picture, not a game: a four-sided shape makes two more shapes, and each new shape has a circle even as you move the corners."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick Names or the two hints to see more of the drawing.
---

Move one corner of ABCD and almost every point in the picture jumps. Yet E, F, G, H always lie on one circle, and the four perpendiculars enclose a shape that always has an incircle centred at exactly the same point. That is Duane DeTemple's discovery.

## Why EFGH is cyclic

E is where the [exterior angle bisectors](wiki:Angle_bisector) at A and B meet. The outside angle at A is 180&deg; minus the inside angle BAD, so the angle EAB is half of that; the same at B gives EBA. Hence

> `&ang;FEH = &ang;AEB = 180&deg; - &ang;EAB - &ang;EBA = (&ang;BAD + &ang;ABC)/2.`

The same argument at C and D gives `&ang;FGH = (&ang;BCD + &ang;ADC)/2`. The angles of a four-sided shape add to 360&deg;, so those two angles add to 180&deg;. Opposite angles adding to 180&deg; is exactly the test for a [cyclic quadrilateral](wiki:Cyclic_quadrilateral).

## Why PQRS has an incircle

Look at the triangle EHS. The line SE is perpendicular to AB and SH lies along the outside bisector at A, so both angles at E and H are half of BAD: the triangle is isosceles. Its bisector at S is therefore also the [perpendicular bisector](wiki:Perpendicular_bisector) of EH. The same holds at the other three corners of PQRS. Perpendicular bisectors of the sides of a cyclic shape all meet at the centre O of its [circumcircle](wiki:Circumcircle), so the four angle bisectors of PQRS meet at that same O. Being equally far from all four sides makes O the centre of an [incircle](wiki:Incircle).

## What the test checked

The logic test checks the two formulas above and `&ang;SEH = &ang;BAD/2` on fixed shapes and on hundreds of random convex four-sided shapes; all three hold to drawing precision. It also confirms the page's three extras: EFGH is cyclic, a [parallelogram](wiki:Parallelogram) makes EFGH a [rectangle](wiki:Rectangle), and a rectangle makes EFGH a square. Sometimes the four perpendiculars all pass through O at once, so PQRS collapses to that single point, just as the article says.

## One drawing detail

The article still embeds the Java applet, so the construction here follows its bytecode exactly. Its smaller blue circle is drawn with the applet's own radius rule: the average of four projected distances, labelled GetSmallRadius. That radius is not always the true inradius of PQRS. The incircle described in the article is concentric with the big circle, but the small blue guide circle can be smaller than it; the logic test records that difference instead of hiding it.

:::tip
Try dragging the corners into a rectangle, then tick Hint 2: the perpendiculars all run through the same point and PQRS shrinks to it.
:::
