---
game: "This is a picture, not a game: three circles carve out eight curved triangles, and another circle can touch four of the little circles drawn inside them."
howToPlay: Drag a circle, its centre dot or its edge dot; pick a triangle from the drop-down and tick the boxes to see the other circles. Press Reset to start again.
---

Move the grey circles and watch the coloured ones chase them. Every circle you see is forced by the three grey ones: the green one sits in the curved triangle you chose, the red ones sit in its neighbours, and the blue one just fits between all four.

## Eight curved triangles

Three mutually crossing [circles](wiki:Circle) can cut the plane into eight regions, one of them reaching off to infinity. Write the two crossing points of circles `c<sub>i</sub>` and `c<sub>j</sub>` as `A<sub>k</sub>` and `A′<sub>k</sub>`, where `i + j + k = 6`. Because the indices are the distinct numbers 1, 2 and 3, that condition has just one answer: circles `c<sub>1</sub>` and `c<sub>3</sub>` meet at `A<sub>2</sub>` and `A′<sub>2</sub>`. The eight sign choices in the drop-down name the eight regions; the logic test samples the board and confirms that all eight really occur.

## Straight sides become curved

Start with a triangle whose three sides are lines. Under [inversion](wiki:Inversive_geometry), a line through the centre becomes another line and every other line becomes a circle through the centre. Inversion keeps angles the same, so a line touching a circle still touches its image. That is how [Feuerbach's theorem](wiki:Feuerbach%27s_theorem) turns into a statement about curved triangles: the [incircle](wiki:Incircle) and the excircles of a straight triangle become circles touching the three new ones, and the [nine-point circle](wiki:Nine-point_circle) becomes the Hart circle.

## One circle for four neighbours

Pick a base triangle such as `A<sub>1</sub>A<sub>2</sub>A<sub>3</sub>`. The triangles `A′<sub>1</sub>A<sub>2</sub>A<sub>3</sub>`, `A<sub>1</sub>A′<sub>2</sub>A<sub>3</sub>` and `A<sub>1</sub>A<sub>2</sub>A′<sub>3</sub>` each share an arc and two corners with it. The page claims that for every choice of base there is a circle touching the four incircles; this is Hart's theorem, and the Hart circle plays the part of the nine-point circle here. The applet finds each of those circles by solving the [problem of Apollonius](wiki:Problem_of_Apollonius): there are two [tangent](wiki:Tangent) solutions, and it keeps the one that also touches the green incircle. The logic test checks all 8 base choices: at the starting position every tangency is exact to six decimal places.

## What the old applet really tests

Its tangency test accepts a point within 2 pixels of a circle, so a nearly straight-line arrangement can pass with a small gap: the logic test builds a pair that passes that test while missing exact tangency by one pixel, and checks the generated eight-region arrangements at full precision. The theorem is exact; the drawing's tolerance is not. The applet also computes a "signature" for the two solutions and never uses it — a harmless leftover. Hart Circle is not [Hart's inversor](wiki:Hart%27s_inversor): that is a four-bar linkage which turns circular motion into straight-line motion, while this is a circle theorem about curved triangles.

:::tip
Tick “Show additional circles”, then drag one grey circle right up to another: the blue circle stretches, but it keeps touching the four coloured ones.
:::
