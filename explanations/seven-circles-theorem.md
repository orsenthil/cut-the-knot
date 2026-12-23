---
game: Make six circles touch each other in a ring around one big circle and watch three straight lines; there is nothing to win or lose.
howToPlay: Drag the dots marked O, B and 1 to 6 (or pick one and press the arrow keys). A Close button makes the ring for you.
---

Seven circles: a big one, C, and six that each touch it and also touch their two neighbours in a ring. Join the points where opposite circles touch C. The three lines tend to pass through one point. This is the Seven Circles Theorem, published in 1974 by Evelyn, Money-Coutts and Tyrrell. "Tend to" matters: the theorem is about the right ring.

## Chords that meet

Six points `A, B, C, D, E, F` in order round a circle have [concurrent](wiki:Concurrent_lines) chords AD, BE, CF exactly when `AB · CD · EF = BC · DE · FA`, a chord version of [Ceva's theorem](wiki:Ceva%27s_theorem). If two touching circles of radii `p` and `q` both touch C (radius `R`) from inside at A and B, then

> `AB² = 4R² · f(p) · f(q)`, where `f(x) = x / (R − x)`

Outside C use `f(x) = x / (R + x)`. Around a ring of six, each circle appears once in `AB · CD · EF` and once in `BC · DE · FA`, so the two products are equal. (The last line of the cut-the-knot proof of the formula reads `p(R − p) · q(R − q)`; it should be `p/(R − p) · q/(R − q)`. Its final proof also muddles the numbering of the six points.)

## Two choices for the sixth circle

Given circles 1 to 5, two circles can serve as circle 6, and only one makes the lines meet. But *both* make the two products equal. The chord test needs the six points in order round C, which the proof never checks. Press *Close inside*, then *Other circle 6*: the ring is still closed and the lines now miss.

A test found the exact rule for a ring that is wholly inside or wholly outside C, with distinct touching points. Walk round C, always the same way, from A1 to A2, to A3, and so on back to A1. The lines meet exactly when this walk makes an *odd* number of full turns. So the cut-the-knot remark that the theorem also holds when the touching points are out of order is true for some such rings and false for others: six circles that touch in a ring going twice round C do not give concurrent lines. This is a matter of [parity](wiki:Parity_(mathematics)).

## Outside and mixed rings

Rings outside C work too. There, one of the two choices for circle 6 may not be a circle outside C at all: it is a straight line, or a huge circle with C inside it. That missing one is sometimes the one that would make the lines meet. After *Close outside* the missing one was the other choice in every case tested, so the button can only tell you so.

A circle inside C can touch a neighbour outside C only where both touch C. Some such mixed rings have concurrent lines for the dull reason that all three pass through that shared point. Others do not meet at all: the test builds one with circles 2 and 3 inside and the other four outside.

## Triangles and the Gergonne point

Let circles 1, 3 and 5 grow into straight lines. C becomes the [incircle](wiki:Incircle_and_excircles) of a triangle, with a small circle in each corner, and the three lines still meet. The cut-the-knot page goes on to say that shrinking the corner circles to nothing gives the [Gergonne point](wiki:Gergonne_point). That does not work as stated: a corner circle touching both sides and C has only one size, fixed by the triangle. The theorem's lines meet at a different point, except by symmetry. The Gergonne point comes from joining each corner itself to the opposite touching point, but a corner does not lie on C.

## How this page differs from the applet

As in the applet, six random circles start inside C, each circle's size is set by its centre, and neighbours count as touching when they are within 2 units. The three buttons other than *New circles* are additions. The applet had three pairs of cartoon eyes that opened wide when the ring closed; here the status line says so. The dashed continuations of the lines are new, and the middle dot turns green only when the lines meet to within 6 units. A point dragged off the drawing stops at the edge.

:::tip
Try closing the ring by hand: drag the centres until a red mark appears between every pair of neighbours. The arrow keys help with the last gap.
:::
