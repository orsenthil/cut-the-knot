---
game: "This is a picture to play with, not a game: a triangle slides along two crossing lines, and its third corner P does something surprising."
howToPlay: Drag the dots, or click one and use the arrow keys. Tick &ldquo;trace&rdquo; to see the line that P stays on.
---

Two lines cross at O. A triangle APB has one corner A on the first line and another corner B on the second, and the third corner P is wherever the triangle's shape puts it. Slide A and B and the whole triangle moves, yet P never leaves one straight line through O.

## Why P stays on a line

The corners O, A, B and P always lie on one circle: the corner angle at P is kept [supplementary](wiki:Supplementary_angles) to the angle AOB (the applet builds P from the angles at A and B, whose sum is the angle between the lines). Now look at angle PAB and angle POB. Both are [inscribed angles](wiki:Inscribed_angle) standing on the same arc PB, so they are equal. The triangle's shape is fixed, so angle PAB is fixed, so angle POB is fixed: the line OP always makes the same angle with the line OB, wherever A and B are.

## Sliding as a stretch

Look at two positions of the triangle. The three lines OA, OB and OP are the same in both, so the second picture is the first one stretched from O: a [homothety](wiki:Homothety) with centre O keeps every angle and moves each corner along its own line through O. That is why P stays on its line. The logic test confirmed this over thousands of random drags, including positions where A is on the far side of O.

## What the checks corrected

The old page says the triangle &ldquo;grows in size for a short while&rdquo; as one corner is pulled and the other nears O. The triangle APB does not: its side AB has a fixed length and its angles never change, so it stays exactly the same size. What grows and then shrinks is triangle AOB, whose area is greatest when OA = OB. The page also says angle APB is supplementary to AOB. That holds while P and O are on opposite sides of AB (the starting picture); if you drag P to O's side of AB, the two angles are equal instead. Both cases follow from the same circle.

## Two famous cases

With AOB = APB = 90 the circle has AB as its diameter, and when OA = OB the line OP cuts the right angle in two halves of 45. With AOB = 120 and the angles at A and B both 60, triangle APB is equilateral, as in the Bicycle problem from the page's reference. The test confirms both.

:::tip
Tick &ldquo;hint&rdquo;, then drag P around the circle: the two green arcs, at O and at B, stay equal.
:::
