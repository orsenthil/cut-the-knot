---
game: "Three travellers walk along the roads of a triangle, joined by green lines you can move. There is nothing to win: move things and watch what never changes."
howToPlay: Drag a corner or a green line (a line&rsquo;s middle slides it, an end swings it); press a line to take up the hollow dots. With the keyboard, Tab to a dot and use the arrow keys.
---

Three travellers walk along the three roads of a triangle, one on each road, each at a steady speed, and green lines join them in pairs. The surprising fact is that if every pair of travellers meets at a crossroads, then the three of them are always in one line, unless all three roads pass through a single point. The hollow dots P&prime;, Q&prime;, R&prime; are where the other lines cut the roads: press a line and they become the travellers.

## Two travellers on two roads

Take two travellers on two roads that cross at `C`, with steady speeds `v<sub>1</sub>`, `v<sub>2</sub>` and distances `d<sub>1</sub>`, `d<sub>2</sub>` still to go. They reach `C` at the same moment exactly when `d<sub>1</sub>/v<sub>1</sub> = d<sub>2</sub>/v<sub>2</sub>`, that is when `d<sub>1</sub>/d<sub>2</sub> = v<sub>1</sub>/v<sub>2</sub>` never changes. Two triangles with a common corner at `C` and the same ratio of sides are [similar](wiki:Similarity_(geometry)), so `PQ` stays parallel to itself for ever: `PQ &parallel; P&prime;Q&prime;`. The same holds for the other two pairs. The applet shows it too: grab a line near its middle and slide, and it never turns.

## Why the parallels cannot all be kept

Suppose `PQ &parallel; P&prime;Q&prime;`, with `P&prime;` on `CP` and `Q&prime;` on `CQ`. Then `P&prime; = C + k(P &minus; C)` and `Q&prime; = C + k(Q &minus; C)` for one number `k`. Draw through `P&prime;` a line parallel to `PR`, and through `Q&prime;` one parallel to `QR`; call their meeting point `X`. The sides of triangle `PQR` are parallel to the sides of `P&prime;Q&prime;X`, so the triangles are similar, and the map taking `P` to `P&prime;` and `Q` to `Q&prime;` is just the scaling about `C` by `k`. It takes `R` to `X` as well, so

> `X = C + k(R &minus; C)`.

So `X` always lies on the line `CR`. That line meets `AB` at `R` and nowhere else, so `X` is on `AB` only when `X = R`, that is when `k = 1`, that is when `P&prime; = P` and `Q&prime; = Q`. In the applet&rsquo;s words: relative to `PR` and `QR`, the two lines moved in different directions. The logic test tries a whole grid of triangles and of values of `k`: the crossing point is `C + k(R &minus; C)` every time, and it lands on `AB` only for `k = 1`.

## The three-travellers lemma

Now let every pair meet. Each joining line keeps its direction, so triangle `PQR` keeps its shape and only its size changes. When two travellers meet, one side shrinks to nothing, so the whole triangle shrinks to a point: all three meet at once. Unless the roads are concurrent, that cannot happen while the travellers are not in a line. Hence three travellers who meet in pairs are always [collinear](wiki:Collinearity). The logic test walks three travellers at steady speeds along the roads of random triangles, meeting at the three corners, and finds them in one line at every moment.

## Four travellers

Here is where this picture comes from. Four roads, four travellers, steady speeds; traveller 1 met 2, 3 and 4, and 2 met 3 and 4. Show that 3 and 4 met. Take travellers A, B, C: they meet in pairs, so they are in a line at every moment. Take A, B, D: D is in that same line too. So C and D are always in one line, and since they walk on two roads that cross, they must meet at the crossing. The whole proof is at [4 Travelers](https://www.cut-the-knot.org/4travelers/FourTravelers.shtml).

This port keeps the applet&rsquo;s arithmetic, including its habit of pulling a line&rsquo;s ends back to the edge of the board after each move (a vertical line is even stretched a little past the top and bottom). The corners and the line handles are kept on the board, and the handles are an addition for keyboard players.

:::tip
Turn on &ldquo;Show names&rdquo;, slide one line parallel to itself, then press another line. The hollow P&prime;, Q&prime;, R&prime; become P, Q, R: where did the travellers jump, and why can that not happen with every line kept parallel?
:::
