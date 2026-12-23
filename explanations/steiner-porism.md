---
game: "This is a picture to explore, not a game to win: a necklace of touching circles is bent into a second, lopsided necklace that still closes up."
howToPlay: Drag the dots O, R, C and A left or right, or focus one and use the arrow keys. Pick how many circles to use, and tick Animate to turn the necklace.
---

Two circles, one inside the other, and a string of circles squeezed between them, each touching its two neighbours. Usually the last circle will not fit: it overlaps the first or leaves a gap. But if it does fit, it fits wherever you start. That is [Steiner’s porism](wiki:Steiner_chain).

## Easy when the centres agree

Around a common centre C all the circles of the chain are the same size, so sliding the chain round is just a rotation. With outer radius `a`, inner radius `b` and `s = sin(π/n)`, each link has radius `a·s/(1+s)`, and a chain of `n` links closes in one turn exactly when

> `(a &minus; b) / (a + b) = sin(π/n)`

With `sin(πm/n)` instead, the chain closes after `m` turns, its circles overlapping. For any ratio not of that kind it never closes, whatever the starting place. Like the applet, this page never shows a chain that fails: when you change the number of circles, or the size of the ring, the inner rim is resized so that the chain fits.

## A mirror that keeps circles round

[Inversion](wiki:Inversive_geometry) in the dashed circle, of centre O and radius `k`, sends a point P to the point P&prime; on the ray OP with `OP·OP&prime; = k²`. A circle that misses O becomes another circle; a circle through O becomes a straight line; and circles that touch still touch. So the reflected ring holds a closed chain too, and as the first chain turns, the second one runs round between two circles that do not share a centre.

Where O sits matters. Outside the ring or inside the inner rim, one reflected rim stays inside the other. Inside the ring, the two reflected rims come apart and lie side by side; if O is also inside a link, that link’s reflection is turned inside out and surrounds everything else.

## Why every pair can be straightened out

The proof runs backwards: any two circles that do not meet can be inverted into circles with one centre. The cut-the-knot page argues it like this, for circles lying apart. Points of their [radical axis](wiki:Radical_axis) have tangents of equal length to both. A circle centred there with that radius crosses both at right angles. Take two such circles: they meet, and inverting at one of their meeting points turns them into two straight lines through a point T&prime;. The original circles still cross those lines at right angles, so both are now centred at T&prime;. If one circle is inside the other, first invert about any point in the ring between them, which pulls them apart.

The logic test checked each of these steps on thousands of random pairs and all of them hold. "Do not meet" has to include "do not touch": two touching circles can only be inverted into two parallel lines. And in the non-concentric theorem, when the two given circles lie side by side, one link of the chain may have to surround others or be a straight line.

## What differs from the applet

The points, their starting places, the horizontal line they slide on, 3 to 40 circles starting at 5, and the turn of one sixtieth every tenth of a second are the applet’s. The applet drew a straight line whenever `|OQ² &minus; r²| &le; 100` for a circle of centre Q and radius r, in pixels. That was early for a rim passing close to O, and wrong for a small link lying around O. This page draws the true circle, however large, and a line only when no difference could be seen. Added here: the names of the four points, the status line, the minus and plus buttons and Reset.

:::tip
Drag O into the ring, tick Animate and watch the reflected links grow, burst into a surrounding circle and shrink again. Then focus O and walk it with the arrow keys until it sits exactly on a rim, at 237.5 across: that rim becomes a straight line.
:::
