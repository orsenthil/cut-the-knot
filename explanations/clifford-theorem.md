---
game: Move the dots that hold four circles and watch the points where they cross.
howToPlay: Drag any dot with a mouse or finger, or focus one and press the arrow keys to move it. Press Reset to put the circles back.
---

Four circles make a ring. At each join they cross in two points. Pick one crossing from every join: if those four points sit on a circle, then the four crossings you did not pick sit on a circle too. Move the dots and the picture keeps making that happen &mdash; and sometimes it shows more than one pair of circles.

## Four circles, four pairs of crossings

The circles are numbered 1 to 4. Circle 1 meets circle 2, circle 2 meets circle 3, circle 3 meets circle 4, and circle 4 meets circle 1. Write the two crossings at join `k` as `z<sub>k</sub>` and `w<sub>k</sub>`. Circle `k` carries both `z<sub>k-1</sub>` and `z<sub>k</sub>`, and also `w<sub>k-1</sub>` and `w<sub>k</sub>`. The green circles are the four you can move; the red one passes through four chosen crossings and the blue one through the other four.

The circles have to meet in this order for the picture to work. The applet tries the orders 1234, 1243 and 1324 and uses the first one whose four neighbouring pairs all cross. It never grows or shrinks a circle by itself: you do that with the rim dot, because each circle's centre is one dot and its radius is the distance to the other dot.

## Angles and complex numbers

The page's proof uses [complex numbers](wiki:Complex_number). By [Euler's formula](wiki:Euler%27s_formula), the ratio `(a-c)/(b-c)` has size `r` and angle `g`, where `g` is the angle the two segments make at `c`. Four points are [concyclic](wiki:Concyclic_points) exactly when the [cross ratio](wiki:Cross-ratio_(mathematics)) `[(a-c)/(b-c)] / [(a-d)/(b-d)]` is a real number: equal angles on the same chord, or angles that add to 180&deg;.

Each of the four circle joins gives a real cross ratio, because the four points at that join lie on one of the green circles. Multiply the four real ratios and the answer is still real.

## What the product really says

The page then says that the product of (1) to (4) equals (5), the `z` cross ratio times the `w` cross ratio. That step is wrong. The logic test tried 600 sets of arbitrary points, and the product never equalled (5); the quotient was not even a real number, apart from rare coincidences. What is true for any eight points is

> `(5) = (1)·(3) / ((2)·(4))`

The test confirms this identity on the same 600 sets. With it the proof works. Each of (1) to (4) is real, because its four points lie on one green circle, so (5) is real. A product of two complex numbers that is real makes one factor real exactly when the other is. So if the `z` cross ratio is real, the `w` cross ratio is too, and the `w` points are concyclic. The test also builds 1,200 rings in which the `z` points are exactly concyclic. In every one the `w` points are concyclic too, and the applet finds a red/blue pair. Random circles almost never pass.

## Rectangles after inversion

Gerald Brown pointed out a pretty special case: four circles through one common point, each crossing two of the others at right angles (and touching the fourth there, since their centres lie on the same axis). An [inversion](wiki:Inversive_geometry) centred at that point turns two of them into vertical lines and the other two into horizontal lines. Their other four crossings become the corners of a rectangle, which is a cyclic figure, so the original four crossings are concyclic as well. The test checks 300 such rings: after inversion the four images have equal diagonals, the same midpoint and right angles.

:::tip
Start at Reset and drag just one rim dot. How many red/blue pairs can you make appear? Then try to arrange all four circles through nearly one point, and watch the Clifford circles grow.
:::
