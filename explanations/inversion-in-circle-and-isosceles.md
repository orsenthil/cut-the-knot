---
game: A small circle is tucked between a big circle, a smaller circle and a sloping line; this picture shows why its centre sits straight above the point B.
howToPlay: Drag the blue dot B along the line, or focus it and use the arrow keys. Press the toggles and the Steps to follow the proof.
---

Move B along the diameter and the little circle changes size and position. Its centre Q still stays on the upright through B. That is the whole Sangaku puzzle, and one change of viewpoint explains it.

## The exact claim

Circle `S` has diameter `AC`, `B` lies on `AC`, and circle `G` has diameter `AB`. The perpendicular bisector of `BC` meets `S` at `E`, so `BE = CE` and the [triangle](wiki:Isosceles_triangle) `BCE` is isosceles. Circle `W` is drawn in the curved gap between `S`, `G` and the side `BE`. The claim is: `QB` is perpendicular to `AC`, where `Q` is the centre of `W`. The logic test checks it at 1001 draggable positions: the horizontal offset `Q.x - B.x` is zero, and the distances from `Q` to `S`, `G` and `BE` all equal the radius of `W`.

## Turning the picture inside out

Now invert in a circle centred at `B` with radius `R/1.5`, where `R` is the radius of `S`. A point `P` goes to `P'` on the same ray with `BP &times; BP' = (R/1.5)&sup2;`. Circles through `B` become lines and circles not through `B` become circles, so `S` becomes the circle `S'` on `A'C'` as diameter, `G` becomes the straight line `G'` touching `S'` at `A'`, and `W` becomes a small circle `W'`. This is ordinary [circle inversion](wiki:Inversive_geometry), and it keeps the angles of the picture.

## Why the inverted circle fits

Let `u = OB/R`. Solving the two tangencies directly gives the radius of `W` as `r = R(1-u&sup2;)/(3+u)`, and the height of `Q` above `AC` as `&radic;(r(r+AB))`. These are exactly the square-root formulas used by the applet: `t = AB/(2R)`, `height = 2R &middot; (t/(1+t)) &middot; &radic;(2(1-t))`. In the inverted picture, `A'UE'` is isosceles and `V`, the centre of `W'`, gives `BV = BU`. With `L` the centre of `S'`, two right angles and the [Pythagorean theorem](wiki:Pythagorean_theorem) give

> `LV&sup2; = LB&sup2; + BV&sup2; = (R'&minus;A'B)&sup2; + BU&sup2; = (R' + r')&sup2;`

So `W'` touches `S'`: since inversion keeps tangency, `W` touches `S` as required. The test verifies each equality in that chain, not just the last one.

## About the original

The Java applet offered four checkboxes (names, premise, statement, inversion) and radio buttons for Steps 0 to 5; the same options are here as buttons, with Step 0 selected at the start. It lets you drag only `B`, which is what this port does. The sibling applet behind the page's *other solution* proves the same claim using inversion with a negative power and Feuerbach's theorem; it lets you drag `A`, `B` and `C`, draws extra points `F, K, L, M, N` and has Steps 0 to 4 instead. Both applets place the same circle `W`, so this port follows the first applet and the first proof. The original page credits the solution to N. Bowler; the puzzle is Alexander Bogomolny's.

:::tip
Press **Statement** to see the right angle at B, then press **Inversion** and walk through Steps 1 to 5 to watch the proof appear.
:::
