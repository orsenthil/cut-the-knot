---
game: See how much of a wall mirror a person needs to see both their head and their toes; there is nothing to win or lose.
howToPlay: Drag the blue head, eye and toe dots to change the figure, or focus a dot and use the arrow keys. Tick the boxes to show names, reflections or to hold the eye level, and press Reset to start again.
---

The page asks for a 66-inch person standing 5 feet from a wall mirror: how long must the mirror be to show their head and their toes? The surprising answer depends on just one of those numbers.

## Half of your height

The mirror must be half as tall as the person: `mirror = height / 2`. For a 66-inch person that is `33 inches`, whether the wall is 5 feet away or much closer. The logic test checked this formula on 139,968 arrangements of head, eye, toe and wall — including the exact 66-inch example — and found no exception.

## Images behind the wall

Your [reflection](wiki:Reflection_(physics)) appears as far behind the wall as you are in front, at the same height. If the wall is at `x = m`, a point at `x` has an image at `2m - x`. Tick "Show reflections" to see the yellow images `H'`, `E'` and `T'`. The sight line from your eye `E` to `H'` crosses the wall halfway between your head and your eye; the line to `T'` crosses halfway between your eye and your toes. The test verified those crossings with exact line intersections.

## Why distance and eye height drop out

Call those two crossing heights `A = (H + E)/2` and `C = (T + E)/2`. The mirror length is `C - A = (T - H)/2`: the wall position `m` and the eye height `E` both cancel. In the triangle with corners `E'`, `H` and `T`, `A` and `C` are the [midpoints](wiki:Midpoint) of two sides, so `AC` is a midline parallel to `HT` and half its length. That is why it is also the shortest mirror that works: any shorter piece of the wall misses one of the two sight lines. The test checked all 84 ordered height triples and 3,024 shorter pieces of wall.

## One quirk of the original

The Java applet sorts the three dots by height and calls the top one head, the middle one eye and the bottom one toes. Drag the eye above the head and the names follow the new order, so the mirror becomes half the span of all three dots rather than half the original head-to-toe distance. This port keeps that behaviour, but holds each dot inside the board so it cannot be lost off-screen. The page's claim is confirmed for the normal order, where the eye lies between the head and the toes.

:::tip
Try ticking "Show reflections" and sliding the eye up and down: the green A and C dots stay exactly where they were, while the pink sight lines swing around them.
:::
