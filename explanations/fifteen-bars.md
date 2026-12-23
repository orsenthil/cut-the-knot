---
game: Fifteen rods joined into a bendy frame make a triangle ABC; bend it and watch what the big triangle does.
howToPlay: Drag a dot from 1 to 6 to swing its small triangle around point 7. Choose &ldquo;Set up&rdquo; to move A, B, C or 7 and build a new frame.
---

Draw the three parallels to the sides of a triangle through a point 7. They cut off three small triangles `127`, `347` and `567`, each a copy of ABC, and leave three [parallelograms](wiki:Parallelogram). Make every side a rod and every corner a swivel joint. The surprise, credited by cut-the-knot to Clifford and Cayley, is that however you bend this [linkage](wiki:Linkage_(mechanical)), ABC keeps its shape.

## Fifteen rods, ten joints

A joint needs two numbers to say where it is, so ten joints need 20. Each rod fixes one of them, which leaves `20 &minus; 15 = 5`. Three of these slide or turn the whole frame; the other two bend it. In the picture the three small triangles turn about 7, and turning all three together only turns the frame. The parallelograms change their angles but stay parallelograms. (A real rod frame has one more trick: when a parallelogram is squashed flat it could come out crossed over. The picture never lets it.)

## Why ABC keeps its shape

Treat arrows in the plane as [complex numbers](wiki:Complex_number), so that one multiplication both stretches and turns. Let `a, b, c` be the corners when set up. The three small triangles are copies of that triangle, stretched and turned by numbers `u, v, w`. Because the other pieces are parallelograms, `B = 1 + 6 &minus; 7`, `C = 2 + 3 &minus; 7` and `A = 4 + 5 &minus; 7`. Add up the arrows and everything collects:

> `B &minus; A = (u + v + w)(b &minus; a)`
> `C &minus; A = (u + v + w)(c &minus; a)`

Both sides are multiplied by the same number, so ABC is the old triangle stretched by `|u + v + w|` and turned. With 7 inside, `u, v, w` start as positive shares adding to 1, so swivelling can never make ABC bigger than it was set up.

## The same fact as a spiral similarity

The cut-the-knot page gives Honsberger&rsquo;s proof. Let S be the [spiral similarity](wiki:Spiral_similarity) that takes side 56 of triangle 567 to side 57. It takes the arrow 47 to 43 and 71 to 72, because the other two small triangles have the same shape. Walking `AB = A5 + 56 + 6B` and applying S gives `43 + 57 + 72`, which is `AC`. So S takes AB to AC, whatever the swivel.

## Three machines, one curve

Hold A and B still. Since ABC keeps its shape, C cannot move either. Now point 7 is carried by three separate four-bar machines at once, one on each side of ABC: for instance rods A5 and B6 with the triangle 567 riding on top. All three draw the same curve. This is the fundamental theorem of three-bar motion, also called the [Roberts&ndash;Chebyshev theorem](wiki:Cognate_linkage).

Tick &ldquo;Outline&rdquo; for a bonus: the midpoints of 23, 45 and 61 make a triangle that is exactly ABC at half size, pulled towards 7.

The original applet had one slip: dragging joint 6 turned joint 5 through angle A instead of angle C, bending triangle 567 out of shape. At the start those two angles differ by only a couple of degrees. Here the triangle stays rigid, as the theorem says.

:::tip
Start over, then swing joint 5 half way round (Shift and an arrow key, twelve times). The shares are 1/6, 2/6 and 3/6, so `u + v + w = 0` and ABC shrinks to a single point.
:::
