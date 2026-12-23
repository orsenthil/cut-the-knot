---
game: "This is a jigsaw of squares on a triangle: five pieces from the biggest square fit exactly into the two smaller ones."
howToPlay: Drag A, B or C with a mouse or finger, or focus a point and use the arrow keys. Tick Hint to see the slide line; press Free C to move it anywhere, Reset diagram to start again.
---

The page calls this *Olof Hanner's Jigsaw Puzzle*: Hubert Shutrick reported it as a variant of K. O. Friedrichs' tessellation, and Frederickson (p. 34) calls it an "uncentered Perigal's dissection". The drawing below keeps the old construction; the check script tests the page's claim rather than taking it on trust.

## Three squares on a right triangle

A, B and C form a [right triangle](wiki:Right_triangle) with its right angle at C. A square hangs outside each side. Write the short sides `a` and `b`, and the longest side `c`. The claim behind the puzzle is the [Pythagorean theorem](wiki:Pythagorean_theorem): `a² + b² = c²`, so the two smaller squares have exactly the area of the biggest one.

## Five pieces, sliding only

The solid colours show five pieces in the squares on the legs; the dashed copies are the same five pieces moved into the square on AB. Every move is a translation: no piece turns over or rotates. That is what makes this a [dissection](wiki:Dissection_(geometry)) proof — the pieces fit before and after, so the areas must agree. The logic test checks congruence, non-overlap and complete coverage for right triangles from 5° to 85°, in both leg orders, and at three sizes.

## Why C stays on a circle

When you grab C the old applet puts it on the triangle's [circumcircle](wiki:Circumcircle). Moving a point along a circle keeps the angle subtended by the fixed chord AB, so the right angle at C survives the drag. With Hint on, the dashed line from C runs to the point on the far side of the AB square; that is the applet's own guide. Dragging A or B rebuilds C at a right angle again. Clicking the triangle or pressing Free C releases the circle, and then the five pieces stop fitting until you drag A or B.

## What the old applet kept

The bytecode chooses one of two collections according to which leg is longer. Its third method, for legs within half a pixel of equal length, is empty: at that moment the old canvas simply kept whatever pieces it had drawn before. This port has no previous drawing, so it shows no pieces in that narrow band. It also swaps the labels A and B after a drag that sends C below AB, exactly as the old code did. Nothing here can be won or lost; exploring the drawing is all there is.

:::tip
Tick Hint, drag C around until it sits on the dashed guide line, then press Free C and nudge C by hand to see the pieces miss their squares.
:::
