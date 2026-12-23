---
game: Two straight lines meet at a point, and you walk between them in equal steps to see what happens when you keep going; nothing is won or lost.
howToPlay: Drag a dot, or focus it and press the arrow keys, to move the lines and the starting points. Change the angle, press the step buttons to walk, tick Show boxes to reveal the folds and ghost walk, and press Reset to clear the picture.
---

Dan Shapiro invented this problem at Ohio State University, and William McWorter sent it to Alexander Bogomolny. Walk from one line to the other with every step the same length: the turn between a step and its folded copy depends only on the angle between the lines, never on where you started. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RightAngle.shtml) still embeds the Java applet this port follows.

## The angle between a step and its fold

Let the lines through O meet at an [angle](wiki:Angle) `f`. If A is on one line and B on the other, the first step is B to A and the second is A to C. Fold the picture across the line AO: C lands on C'. Because those two steps have the same length, the triangle ABC is isosceles, and tracing the angles around O gives

> `angle BAC' = 180&deg; &minus; 2f`.

The starting position only changes the size of the steps, not that angle. The logic test checked this on 1,700 combinations of `f` and the two starting fractions, with every integer angle from 1&deg; to 189&deg;; the largest error was below a millionth of a degree. For a reflection across a line, an ordinary angle cannot be negative: for `f` above 90&deg; the measured angle is `|180&deg; &minus; 2f|`. At `f = 45&deg;` it is exactly 90&deg;, which is why the applet is called RightAngle.

## When the walk closes

Folding again and again turns the walk into a broken line whose sides are all the same length and whose turns are all `180&deg; &minus; 2f`. If it closes in `n` steps, those sides form a [regular](wiki:Regular_polygon) or [star polygon](wiki:Star_polygon). The page says that for a start away from O the polygon is walked twice, so `f = 2 &times; 180&deg; / n`. That is right only when `360&deg;/f` is an even whole number. The true rule from the sweep of all integer angles is: the walk closes at the smallest even `n` with `n &times; f` a multiple of 360&deg;. For `f = 40&deg;` the page would give 9 steps, but 9 is odd and the walk takes 18; for `f = 45&deg;` it really takes 8, and for `f = 60&deg;` it takes 6.

Of the 189 angles from 1&deg; to 189&deg;, 178 closed exactly at that count; nine stopped early with the applet's own `Precision error` message, because a ghost ray passes extremely close to O and the bytecode's line intersection loses precision, and two (1&deg; and 180&deg;) were still walking after 400 steps. The page also says the slider runs 0&deg; to 179&deg;, but the panel's scroll bar actually allows 0&deg; to 189&deg;, so this port keeps the applet's range.

## What the ghost walk keeps fixed

Each folded point is the [mirror image](wiki:Reflection_(mathematics)) of a real point in a line through O, so the two are always the same distance from O. That [invariant](wiki:Invariant_(mathematics)) held for every tested angle and step to within a ten-millionth of a board unit. It does not mean all dots sit on one circle: the starting dots are at 0.4 and 0.3 of their rays, so their distances differ. Tick the boxes to see the fold rays, the ghost walk and the two distance labels side by side.

:::tip
Set the angle to 45&deg;, press Ten steps and then tick folds and ghost lines: the right angle at the start becomes a closed square of steps.
:::
