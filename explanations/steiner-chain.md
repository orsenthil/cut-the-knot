---
game: "This is a picture to explore, not a game to win: a chain of circles runs round the ring between circle A and circle B, and you try to make its two ends meet."
howToPlay: Drag the dots to move point P or change the circles, or drag inside a circle to move all of it. With a keyboard, press Tab to pick a dot or circle, then use the arrow keys.
---

Circle 1 goes through P and touches both A and B. Circle 2 touches A, B and circle 1, and so on round the ring. Usually the last circle bumps into the first or stops short of it. Sometimes it fits perfectly, and then something surprising is true: it fits perfectly wherever the chain starts. This is [Steiner's porism](wiki:Steiner_chain), found by [Jacob Steiner](wiki:Jakob_Steiner).

## The easy case: two circles with one centre

When A and B are [concentric](wiki:Concentric_objects), with radii `r` and `R`, every circle of the chain has the same radius `(R &minus; r) / 2`, and its centre is `(R + r) / 2` from the middle. Each one takes up the same angle, so the number that fit in one full turn is

> `n = 180&deg; / arcsin((R &minus; r) / (R + r))`

The chain closes in one turn exactly when `n` is a whole number. Moving P just turns the whole chain, so where it starts cannot matter. With `R = 3r` the arcsine is 30&deg; and exactly six circles fit.

## Off-centre circles too

The applet's page states the theorem for two concentric circles. That is true, but it is only the easy case: it holds for *any* circle A inside any circle B, and the applet itself opens with off-centre circles. The reason is [inversion](wiki:Inversive_geometry), a way of turning the plane inside out that sends circles to circles (or lines) and keeps touching circles touching. A well chosen inversion makes A and B concentric. The chain becomes a chain of equal circles, which can be turned freely, and inverting back gives the original. The number per turn is found from the [inversive distance](wiki:Inversive_distance) `&delta;` between A and B, where `e` is the distance between their centres:

> `cosh &delta; = (R&sup2; + r&sup2; &minus; e&sup2;) / (2Rr)`, &nbsp; `n = 180&deg; / arcsin(tanh(&delta; / 2))`

"Either the chain closes or it does not" is about one turn. A chain can also close after several turns: when `n = 3.5`, the eighth circle lands exactly on the first after two turns. This page, like the applet, stops after one.

## Finding each circle

Every step is a [problem of Apollonius](wiki:Problem_of_Apollonius): find a circle touching three given circles (for circle 1 the third is the point P, a circle of size zero). Writing down the three touching conditions and subtracting them in pairs leaves two linear equations and one quadratic. Its two answers are the two neighbours, and the chain takes the one it has not used yet.

## How close is closed?

The applet had pairs of cartoon eyes that opened wide when the last circle came within 2 pixels of just touching the first. Here the chain turns green under the same rule, and the line below the picture says by how much it misses. The opening picture is a good example: it shows 14 circles that look closed, but there is room for only about 13.996, so the last one overlaps by 0.4 of a unit. When the number per turn is only close to whole, moving P can carry a chain across the 2-unit line; an exact fit, as the theorem says, never depends on P.

Three things differ from the applet. It drew no chain at all when the three centres it was working with lay on one line, which includes every pair of concentric circles; that case is now solved. For circles smaller than 6 units its pixel limits are shrunk here, because in a very narrow ring they could end the chain after a few specks. And the chain stops after 600 circles. If P leaves the ring, or A is no longer inside B, the applet still drew whatever its equations gave; those circles are shown dashed, and they are not a Steiner chain.

:::tip
Move the centre of A onto the centre of B, make B's radius three times A's, and drag P round the ring: six equal circles turn like a ball bearing.
:::
