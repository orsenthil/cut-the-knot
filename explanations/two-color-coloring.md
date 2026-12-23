---
game: Straight lines cut the board into regions, and two colours paint every region so neighbours sharing a side are always different; nothing is won or lost.
howToPlay: Drag a line, or drag the two dots at the ends of the highlighted line to swing it. Use Previous and Next to pick a line, and the arrow keys on a focused dot to move it.
---

Lines across a board make a patchwork, and the patchwork can look complicated. The surprising fact is that no matter how many lines you add, two colours are enough: paint every region so that any two regions sharing a side get different colours.

## Add one line at a time

One line cuts the board into two [half planes](wiki:Half-plane), and one colour each does the job. Now add a genuinely new line. Pick one side of it and leave those colours alone, but swap the two colours everywhere on the other side. Neighbours on the unchanged side still differ from each other, and neighbours on the swapped side still differ too, because swapping both colours cannot make different colours equal. The only new neighbours are the two halves of a region that the new line cuts in two: they started with the same colour, and exactly one half was swapped, so now they differ. That step, repeated for every new line, is [induction](wiki:Mathematical_induction): true for one line, and preserved when one more line arrives.

## Count the sides you are on

Every line has a direction, from its first dot to its second, and a chosen side: the side where `cross = (x2 &minus; x1)(y &minus; y1) &minus; (y2 &minus; y1)(x &minus; x1)` is positive. Count how many chosen sides contain a point. Its [parity](wiki:Parity_(mathematics)) gives the colour:

> `colour = even number of chosen sides &rarr; first colour`
> `colour = odd number of chosen sides &rarr; second colour`

Step across one line and exactly one count changes by one, so the parity flips and the colour changes. That is exactly the swapping picture above, with the counting done all at once.

## Why there are only two paintings

Think of the regions as pieces in a [graph coloring](wiki:Graph_coloring) problem: pieces are joined when they share a side, and joined pieces must differ. Pick any region and choose its colour. Every neighbour is forced to take the other colour, their neighbours are forced back again, and so on. Nothing ever gets stuck, because there is always a chain of side-sharing neighbours from any region to any other: join two points by a straight segment (nudging it slightly if it passes exactly through a crossing) and follow the regions it passes through. So the first choice is the only choice, and there are exactly two good paintings with two named colours, swapped versions of each other. Regions that only meet at a point are not joined and may match: diagonally opposite pieces at a crossing do.

## When two lines lie on top of each other

This holds only when no line is drawn an even number of times. Crossing a doubled line changes the count twice, so the parity comes back to where it was and the regions on its two sides get the same colour on this page; crossing a tripled line changes it three times, so they differ again. A good painting still exists in that case &mdash; treat the repeated line as a single line &mdash; but counting every drawn copy flips the colour once for each copy, so it only produces that good painting when every distinct line appears an odd number of times. The status line warns you when the regions across a doubled line share a colour.

:::tip
Try five parallel lines, then swing them round so all five pass through one point. In both cases, follow the colours along the outside: they alternate all the way.
:::
