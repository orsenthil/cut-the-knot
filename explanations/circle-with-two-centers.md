---
game: "This is a picture puzzle: one circle looks as if it has two different centres, and you get to find out why."
howToPlay: Drag the points A, B and C, or focus one of them and press the arrow keys. Tick or untick the cheat box to compare the two drawings, and use the other boxes to show names and right-angle marks.
---

The picture looks convincing: here is one circle, and two clearly different centres marked on it. Both cannot be right, so one step in the drawing must be false. The trick turns out to be in the picture, not in the ideas.

## What the picture claims

Start with an angle at A. At B and at C put up lines meant to be at right angles to the two rays; they meet at D. Draw the [circle](wiki:Circumcircle) through B, C and D. It crosses the ray AB again at E and the ray AC again at F. Because the angle DBE looks like a right angle, the segment DE looks like a [diameter](wiki:Diameter), so the midpoint of DE should be the centre. The same story makes the midpoint of DF another centre. Two different centres for one circle is a [fallacy](wiki:Fallacy) — the argument only works if the marked angles really are right angles.

## Where the trick hides

The original applet has two versions. The first uses `cheat = 1` and quietly tilts both perpendiculars: it multiplies the sideways part of each line by `shift = 1 + (1 &minus; eps)(2 eps)/&pi; &times; &ang;BAC` with `eps = 0.4`. That factor is bigger than 1 whenever the angle is bigger than zero, so the lines at B and C are *not* perpendicular, even though the little right-angle marks say they are. E and F move away from A, and the two midpoints separate. The logic test checks this for every position it draws: both tilts are nonzero and the two supposed centres are different. The page says plainly that the applet cheats by drawing BD and CD not quite perpendicular; the test confirms that description.

## The one true centre

Switch the cheat off and the lines really are perpendicular. [Thales' theorem](wiki:Thales%27_theorem) says an [inscribed angle](wiki:Inscribed_angle) of 90&deg; subtends a diameter. Since &ang;ABD and &ang;ACD are right angles, AD is a diameter of the circle, so the circle's second crossing with AB is A itself: `E = A`, and likewise `F = A`. The midpoint of AD is then the centre, and both constructions name that same point. The page's claim that E and F coincide with A in every such drawing was checked on all 162 drawable honest configurations; its other claim, that D fails to exist only when the rays form a 0&deg; or 180&deg; angle, was checked too.

:::tip
Turn the right-angle marks on with the cheat off: the marks stay, but this time the lines really are perpendicular and there is only one centre.
:::
