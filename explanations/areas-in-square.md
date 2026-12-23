---
game: A square is split into four coloured parts. Move the point on the left side to see how their sizes compare. There is nothing to win or lose.
howToPlay: Drag E up or down, or focus it and use the arrow keys. Set N in the box, drag the top-right corner to change the size, and tick the boxes to see the colours or the little grid.
---

A square is cut by two lines into four pieces. Move the point E and the pieces change shape, but their [areas](wiki:Area) keep the same pattern. Here is the pattern and the reason for it.

## The four pieces

The page starts with a [quadrilateral](wiki:Quadrilateral) ABCD that is a square and a point E on AD with DE = AD/N, where N is at least 2. Draw the two lines DB and CE. They cross at M and cut out the four pieces I, II, III and IV. The page's exact claim, which the applet generalises, is

> `I : II : III : IV = 1 : N : N&sup2; : N&sup2; + N - 1`

Set N = 2 and E is the midpoint of AD: the original puzzle asks for the ratios and the answer is 1 : 2 : 4 : 5. The logic test checked the formula for every whole N from 2 to 20 (every value the applet's spinner allows) and for hundreds of random board sizes, E positions and square sizes. It held every time. Dragging E also stops between whole numbers; the very same formula holds there, though the N&sup2; grid only makes sense for a whole N.

## Where the crossing point lands

Take the side of the square to be S, put D at (0,0), C at (S,0), B at (S,S) and A at (0,S). Then E is at (0,S/N). The line DB is `y = x`; the line CE meets it at `M = (S/(N+1), S/(N+1))`. Now the four areas follow by simple triangles:

> `I = S&sup2; / (2N(N+1))`
> `II = N&times;I`
> `III = N&sup2;&times;I`
> `IV = S&sup2; - (1 + N + N&sup2;)I = (N&sup2; + N - 1)&times;I`

The triangles on either side of M are [similar triangles](wiki:Similar_triangles): their matching sides differ by a factor of N, so their areas differ by N&sup2;. That is why the third piece grows as N&sup2; while the first stays smallest.

## Why N&sup2; appears

Mark the sides of a triangle into N equal parts and join the marks by lines parallel to the sides: the triangle splits into N&sup2; equal little triangles. Stretching every side by N multiplies the area by N&sup2;, not N. Tick “dissection” to see those parallel lines in the square — they are the same idea Euclid used in his second proof of the [Pythagorean theorem](wiki:Pythagorean_theorem).

## The applet's letters

The applet turns the page's figure a quarter turn: its A is the page's D, its B is the page's C and its C is the page's B. Its line AC is the page's DB and its line BE is the page's CE. It puts E one N-th of the way up from its A, which is the page's D, so that is exactly DE = AD/N. The colours, from the smallest piece to the largest, are still I, II, III, IV in that order.

:::tip
Try N = 2 for the original puzzle's 1 : 2 : 4 : 5, then drag corner C: the square changes size, but the four ratios never do.
:::
