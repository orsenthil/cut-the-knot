---
game: A red square stays put, and a blue square starts at its centre point and overlaps it; the green part is where they cover each other. There is nothing to win or lose.
howToPlay: Drag the blue dot M, or focus it and use the arrow keys, to make the blue square bigger, smaller or turned around. Watch the green overlap as you move it.
---

The red [square](wiki:Square) ABCD has side 10, so its area is 100, and O is its centre. The blue square MNOP has one corner at O, and M is the corner opposite O, so dragging M resizes and turns it. Surprisingly, once MNOP is big enough, the green overlap is always exactly a quarter of ABCD, no matter which way MNOP points and no matter how big it grows after that.

## Four equal pieces

The sides ON and OP of MNOP meet at a right angle at O. Extend those two side lines across the whole picture — the hint lines do this — and they cut ABCD into four pieces. Turn the picture a quarter turn about O and ABCD lands exactly on itself, while each piece lands on the next one. So the four pieces are all congruent, and the [area](wiki:Area) of each is `100 / 4 = 25`. The shape of a piece changes as you turn M, but its area never does.

## When MNOP is big enough

MNOP lies in the quarter of the plane between the rays ON and OP, so the overlap can only be the piece of ABCD in that same quarter. It is the whole piece exactly when MNOP reaches the corner of ABCD that lies in that quarter: every other point of the piece is closer along both side directions. The distance from O to any corner of ABCD is half its [diagonal](wiki:Diagonal), `5√2 ≈ 7.07`. So if the side `a` of MNOP is greater than `7.07`, it is big enough in every direction; in some directions a smaller square already reaches. Drag M in close and the overlap shrinks below 25, because MNOP is then cut off by its far sides before it reaches a corner of ABCD.

## The area of the union

Adding the two squares counts the green overlap twice, so subtract it once, as in [inclusion–exclusion](wiki:Inclusion%E2%80%93exclusion_principle):

> `area of union = 100 + a² − 25`

For the starting puzzle the squares are congruent, `a = 10`, and the union is `100 + 100 − 25 = 175`. There is another way to see the quarter: two small [right triangles](wiki:Right_triangle) at the corners of the overlap are equal, and swapping one for the other straightens the overlap into an obvious quarter of ABCD.

## Extra clues that do not matter

Moving M along one fixed line through O — in or out, on either side — leaves the two lines ON and OP where they are, so the four pieces stay the same. A condition such as “one square cuts a side of the other in the ratio 1 : 2” only picks out one direction for M; the area argument above works for every direction, so that clue changes nothing. What matters is only whether MNOP is big enough to reach a corner of ABCD.

:::tip
Drag M close to O and watch the overlap drop below 25, then pull it back out along the same line. Press “Make the squares the same size” to see the union 175, and turn M around: the blue square changes shape, but the overlap stays 25.
:::
