---
game: Three dots make a little propeller. Drag them anywhere and watch a blue triangle that never loses its perfect shape.
howToPlay: Drag P1, P2 or P3 with a mouse or finger, or focus a dot and use the arrow keys. Tick the boxes to show the blades or the two matching triangles.
---

The three dots P1, P2, P3 can go anywhere, yet the blue triangle joining three midpoints is always exactly [equilateral](wiki:Equilateral_triangle). That is the Asymmetric Propeller, and it turns out to be Napoleon's theorem in disguise.

## The propeller

Turn each P about the centre O through 60 degrees to get B. Then O, P and B form an equilateral triangle: that is a blade. The triangle B1 B2 B3 is an equal copy of P1 P2 P3, turned through 60 degrees (the box &ldquo;Two equal triangles&rdquo;). The logic test checks both statements on 46,656 positions around the circle and 42,875 positions spread over the whole board.

## Why the midpoints make an equilateral triangle

Write points as [complex numbers](wiki:Complex_number) with O at 0. Let d be the 60 degree [turn](wiki:Rotation_(mathematics)) and j the 120 degree turn. The midpoint of B<sub>i</sub> and the next P is

> `M<sub>i</sub> = (d&middot;P<sub>i</sub> + P<sub>i+1</sub>)/2`

A triangle M1 M2 M3 is equilateral exactly when `M1 + j&sup2;M2 + j&middot;M3 = 0` (or the same with j and j&sup2; swapped). Here the sum is `(1 + d&middot;j)(P1 + j&sup2;P2 + j&middot;P3)/2`, and `d&middot;j = &minus;1`, so it is zero for every choice of the P. The test finds the three sides equal on every position tried, and it also finds that pairing each P with the *next* B instead gives an equilateral triangle too, as the page says. Pairing each P with its *own* B gives a triangle similar to P1 P2 P3, scaled by &radic;3/2: that is the older theorem about similar triangles that the page quotes.

## Napoleon's theorem

Take any triangle ABC with centroid G and put the centre O at G. With X<sub>A</sub> = (B + C &minus; 2A)/3 (two thirds of the median from A), the three points X<sub>A</sub>, X<sub>B</sub>, X<sub>C</sub> are ABC reflected through G, so they are a propeller position. The page's formula (3) says the vector between the centres of the equilateral triangles built on two sides is `X<sub>B</sub> + d&middot;X<sub>C</sub>`. The test confirms it on 2,000 random triangles of both orientations, with one correction of wording: it holds whichever way the equilateral triangles are built, outward or inward, provided d is the same turn that built them (the page leaves the orientation loose). Napoleon's triangle is therefore equilateral, and the test finds that the propeller's blue triangle is exactly &radic;3/2 times as large as the [Napoleon](wiki:Napoleon's_theorem) triangle built with the opposite turn.

## What the page does differently from the applet

The applet draws the green blades only when &ldquo;Two equal triangles&rdquo; is off (their outlines stay), and it accepts any place on its canvas for a dot; this page keeps the dots on the board. The applet's 90 degree branch is never used, since there are always three points.

:::tip
Tick only &ldquo;Two equal triangles&rdquo;, then drag P1 until the red triangle is very thin or flips over. Does the blue triangle ever stop being equilateral?
:::
