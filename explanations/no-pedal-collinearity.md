---
game: "This is a picture, not a game: three new points made from a triangle and a crossing line always land on one straight line."
howToPlay: "Drag a corner of the triangle, the point O or the line: its ends turn it and its middle slides it. Focus a dot and use the arrow keys instead, and tick the box to show names."
---

Start with any triangle, any point O away from its sides, and any line crossing the three sides. The applet draws three new points from those ingredients. Drag everything you can see: the three points stay on one straight line, even though nothing in the picture was built to make that happen.

## The crossings and the cevians

The crossing line meets BC, CA and AB at `P`, `Q` and `R`. The lines from the corners through O meet the opposite sides at `A'`, `B'` and `C'`: these are the three [cevians](wiki:Ceva%27s_theorem) through one point. Now draw `AP` and `B'C'`; they meet at `X`. Draw `BQ` and `C'A'`; they meet at `Y`. Draw `CR` and `A'B'`; they meet at `Z`. The green line is drawn through X, Y and Z, and it keeps fitting all three however you move the picture. The old program still calls A', B' and C' “feet”, a harmless leftover from the pedal-circle version it was copied from; the construction itself is the cevian one described here.

## What the page claims, and what is true

The old page says X, Y and Z are [collinear](wiki:Collinearity), and says this is a wider claim than [Griffiths' pedal circles](wiki:Pedal_triangle): the crossing line need not go through the triangle's [circumcenter](wiki:Circumcenter), and O need not lie on the crossing line at all. Both statements check out. The logic test tries thousands of triangles, points O and crossing lines, including the applet's own starting picture and a line through the circumcenter; it also checks every nonzero small integer triple in the coordinate proof below with exact integer arithmetic. When the crossing line runs parallel to a side, P, Q or R does not exist; when O lies on a side, a cevian collapses. The status line says so rather than pretending the theorem applies.

## The one-line coordinate proof

In [homogeneous coordinates](wiki:Homogeneous_coordinates) take `A=(1,0,0)`, `B=(0,1,0)`, `C=(0,0,1)` and `O=(1,1,1)`, and let the crossing line be `x/a + y/b + z/c = 0`. Scaling a triple does not change its point. Side AB is `z=0` and the cevian AA' is `y=z`, so `A'=(0,1,1)`, `B'=(1,0,1)`, `C'=(1,1,0)`. The side crossings are `P=(0,b,-c)`, `Q=(a,0,-c)`, `R=(a,-b,0)`, and the three new points are

> `X=(b-c, b, -c)` &nbsp; `Y=(a, a-c, -c)` &nbsp; `Z=(a, -b, a-b)`

The determinant with rows X, Y and Z is zero. The page suggests taking the first two columns away from the third, then adding half of that third column to the others: adding a multiple of one column to another never changes a determinant, and after those moves it cancels in two terms. That is why a single line passes through all three points, for every choice of a, b and c. It also explains the name: the final statement never mentions pedal circles, so Hubert Shutrick's generalization is “no pedal” collinearity. The page embeds the same applet twice, once with names off and once with names on; this port starts with names off, like the first picture, and gives you a checkbox for the second.

:::tip
Try turning the crossing line until it is parallel to a side: one of P, Q and R disappears, and the green line goes too. Move it back and the three points line up again.
:::
