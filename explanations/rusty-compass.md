---
game: Watch a compass stuck at one opening build a triangle with three equal sides on A and B; there is nothing to win or lose.
howToPlay: Drag the points A and B (or pick one and press the arrow keys), slide the compass opening, and tick boxes to see more.
---

The usual way to draw an [equilateral triangle](wiki:Equilateral_triangle) on a side AB is to open the compass to the length of AB. A rusty [compass](wiki:Compass_(drawing_tool)) cannot be adjusted. According to Dan Pedoe, a student drew the figure on this page while doodling, without knowing that it gets round the problem.

## Five circles of one size

Call the opening `R` and let `R &gt; AB/2`. The circles about A and B then meet in two points; take one as D. The circle about D passes through A and B. It meets the circle about B again at E and the circle about A at F. The circles about E and F meet at D and at one more point: C, the yellow dot. Tick *Show names* and *Show lines* to follow along. *Remove circles* hides only the two circles about A and B.

Either meeting point of the first two circles works as D; choosing the other gives the mirror triangle. The choice of E and F matters more than the story suggests. The circle about D meets each of the first two circles in two points, so there are four possible pairs, and only two of them give an equilateral triangle, one on each side of AB. The page follows the applet's pair.

## Why the triangle is equilateral

B, D and E are each `R` apart, so BDE is equilateral and the angle BED is 60°. The points B, D and C all lie on the circle about E, so the [inscribed angle](wiki:Inscribed_angle) BCD is half of that, 30°. The same holds for ACD. The picture is symmetric about the middle line of AB, so `AC = BC` and the angle at C is 30° + 30° = 60°.

The cut-the-knot page says BCD is 30°. That is true only while the opening is shorter than AB. When the opening is longer than AB, which "more than half" allows, D lies beyond C. Then C sees the chord BD from the other side, so BCD and ACD are each 150°. The angle at C is `360° − 150° − 150° = 60°`, and the triangle is still equilateral. Drag the slider past the length of AB and watch the status line.

## Turning by 60 degrees

Measured from D, E and F are the other corners of two equilateral triangles, BDE and ADF, of side `R`. Since the circles about E and F have the same size and share D, `DECF` is a [rhombus](wiki:Rhombus): `C = E + F − D`. Working this out shows that C is exactly B turned 60° around A, whatever the size of `R`.

## What was checked, and what was changed

A test compared this page with the applet's own steps for every slider value against every whole length of AB, for many directions and 40,000 random positions. At exactly half of AB the first two circles only touch; the applet and this page then stop at two circles, although the same steps would still reach C if that single touching point were used as D.

Three small faults in the applet are fixed here. With an opening within 0.1 of AB it left older circles on the screen; this page draws the true ones, where C and D coincide. With the opening only slightly different from AB it could put C on top of D, less than a pixel from its true place. With A on top of B it drew nonsense; this page asks you to separate them. The drawing has the size of the applet's canvas on its page, points stay inside it, and the Reset button is new.

:::tip
Set the opening near AB and move the slider slowly: D and C pass through each other.
:::
