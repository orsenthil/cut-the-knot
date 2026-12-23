---
game: "Turn and stretch your own shapes around a point and watch the copies appear. There is nothing to win: this is a picture to explore."
howToPlay: Press Add, then drag the numbered ring, the dial knob, a corner or a whole shape. Ask for more steps to turn and stretch the copy again.
---

A [spiral similarity](wiki:Spiral_similarity) does two things about one centre: it turns, and it stretches. With stretch 1 it is a plain [rotation](wiki:Rotation_(mathematics)); with no turn it is a [homothety](wiki:Homothety). On the dial, the knob&rsquo;s direction from the dashed line is the turn (used to the nearest whole degree), and its distance compared with the solid circle is the stretch.

## What stays the same

Every length is multiplied by the same number `k`, so angles keep their size, a shape traversed clockwise has an image traversed clockwise ([orientation](wiki:Orientation_(vector_space)) is preserved), and parallel lines go to parallel lines. The one exception is a stretch of 0, which the dial allows: it squashes everything onto the centre, and then there are no angles left to keep.

Only one point stays put: the centre. The exception is the similarity that does nothing, with no turn *and* stretch 1, which keeps every point. A turn of zero alone is not enough: stretch 2 with no turn still moves everything but the centre.

## One formula

Write each point as a [complex number](wiki:Complex_number) `z`. A spiral similarity with centre `c`, stretch `k` and turn `t` is

> `z &rarr; c + a(z &minus; c), where a = k(cos t + i sin t)`

which has the shape `z &rarr; az + b`. Do one after another and you get that shape again, with the two values of `a` multiplied: the turns add and the stretches multiply.

## A chain of similarities

So a chain `z &rarr; Az + B` is usually one spiral similarity, whose centre solves `z = Az + B`, that is `z = B / (1 &minus; A)`. This fails only when `A = 1`: the turns add up to whole turns and the stretches multiply to 1. Then the chain is a [translation](wiki:Translation_(geometry)) by `B` (a slide of length zero if everything returns home).

Order usually matters. Two similarities about the same centre can be swapped freely. About different centres, and with neither of them doing nothing, the two orders always give different results: the turn and stretch agree, but the picture lands in a different place.

## Finding the centre with two circles

The original applet contains a construction, never switched on, for the centre from a segment `AB` and its image `A&prime;B&prime;`. Let the lines `AB` and `A&prime;B&prime;` meet at `P`. Draw the circle through `A, A&prime;, P` and the circle through `B, B&prime;, P`. In general they meet again at the centre. It works because both circles collect the points that see a segment under the same turning angle. It needs care when the lines are parallel (no turn, or a half turn), where there is no point `P`.

:::tip
Ask for two similarities. Set the first to a turn of 90&deg; and the second to &minus;90&deg;, both with stretch 1: the final copy is your shape, only slid. Then try stretches 2 and 0.5 with no turn. Now drag the two centres together and watch the slide shrink to nothing.
:::
