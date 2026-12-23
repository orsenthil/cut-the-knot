---
game: A circle sits inside a square, with a turning square and a smaller circle inside it, and a small square and circle fit under two curves. Drag the dots and see what keeps touching.
howToPlay: Drag a labelled dot, or focus it and use the arrow keys. Slide the angle to turn a square, and use the buttons to start again or show the exact fit.
---

One picture has squares and circles tucked inside each other; the other hides a pair of fractions. Turn the square and the tangencies never change.

## A square, a circle, a square, a circle

Start with a square A. Draw the [circle](wiki:Circle) C that touches its four sides. A [square](wiki:Inscribed_figure) B fits inside C, and a smaller circle fits inside B. If C has radius `R`, then B has side `R&radic;2` and its incircle has radius `R/&radic;2`. So the inner circle's area is exactly half the outer circle's:

> `&pi; (R/&radic;2)&sup2; = &pi;R&sup2; / 2`

## Why turning changes nothing

The corners of B sit on C at angles `45&deg; + &theta;`, `135&deg; + &theta;`, and so on. The distance from the shared centre to any side of B is its corner's radius times `cos 45&deg;`, which is always `R/&radic;2`. That is exactly the small circle's radius, so every side of B is [tangent](wiki:Tangent) to it, whatever the angle. The applet's scroll bar runs from 0 to 50 degrees and starts at 5; the logic test checks all 51 positions on many board sizes. At exactly 45 degrees the applet also draws two lines through the midpoints of A's sides: a harmless quirk of its drawing code, not part of the rule.

## The cupola on the linked page

The cut-the-knot page filed under this applet's name shows a different picture: two quarter circles in a square of side `S` form a gothic cupola, a small square of side `x` sits below, and a circle of radius `r` rests on it. Its corner G lies on a quarter circle, so by the [Pythagorean theorem](wiki:Pythagorean_theorem), `(S/2 + x/2)&sup2; + x&sup2; = S&sup2;`. That gives `5x&sup2; + 2Sx &minus; 3S&sup2; = 0`, with the positive root `x = 3S/5`. The circle touches the curved roof too: `(S/2)&sup2; + (x + r)&sup2; = (S &minus; r)&sup2;`, which with `x = 3S/5` gives `r = 39S/320`. The logic test confirms both fractions for hundreds of sizes. No applet is embedded on that page (checked the live page, its links and archived copies), so it is cited here as the closest verified article; the drawing follows the applet's own code.

:::tip
Try **Turn to 45°** and drag A2 outward: the little circle stays tangent. Then drag G away from the fit and press **Show exact fit** to bring back both fractions.
:::
