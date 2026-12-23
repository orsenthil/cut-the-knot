---
game: "This is a picture to explore, not a game to win: three blue triangles always match each other, and so do three red ones."
howToPlay: Drag any dot, or select it and use the arrow keys. Choose ABC to change the blue shape, or 123 to change the red shape.
---

Nine points make a square table. Read it across and you get three blue triangles, A&#8321;B&#8321;C&#8321;, A&#8322;B&#8322;C&#8322; and A&#8323;B&#8323;C&#8323;. Read it down and you get three red ones, A&#8321;A&#8322;A&#8323;, B&#8321;B&#8322;B&#8323; and C&#8321;C&#8322;C&#8323;. If the first two blue triangles are [similar](wiki:Similarity_(geometry)) with the same orientation (no mirror image), and the three red ones are built on their matching corners with one shared shape, then the third blue triangle has the blue shape too.

## One number for each shape

Treat each point as a [complex number](wiki:Complex_number). A red triangle of a fixed shape always has its third corner at

> `X&#8323; = (1 &minus; &mu;)&middot;X&#8321; + &mu;&middot;X&#8322;`

with the same complex number `&mu;` for X = A, B and C. So the whole third blue triangle is a fixed mixture of the first two. If the second is the first turned, stretched and slid, `z &rarr; a&middot;z + b`, then the third is `z &rarr; ((1 &minus; &mu;) + &mu;a)&middot;z + &mu;b`: the same kind of move, so the same shape. The setup reads the same with rows and columns swapped, which is why the 123 switch works exactly like the ABC one. When `&mu;` is a real number the red triangles are flat, X&#8323; simply divides the segment X&#8321;X&#8322; in a fixed ratio, and this is the Fundamental Theorem of Directly Similar Figures. The page's remark is that the result is that theorem with real coefficients replaced by complex ones.

## The spiral that carries one triangle to another

The page's own proof: if the two blue triangles are slid copies, the third is a slid copy as well. Otherwise exactly one [spiral similarity](wiki:Spiral_similarity) (a turn and a stretch about a centre O) takes the first to the second. Then `OA&#8322;/OA&#8321; = OB&#8322;/OB&#8321; = OC&#8322;/OC&#8321;` and the three angles at O are equal, so triangles A&#8321;OA&#8322;, B&#8321;OB&#8322; and C&#8321;OC&#8322; are similar. Adding the matching red triangles keeps that match, and a second spiral about O takes the first blue triangle to the third. Read the angles as turns with a direction. One small gap: if O happens to be a corner (say the two triangles share A), the ratio `OA&#8322;/OA&#8321;` is 0/0 and that sentence says nothing about A, though the result for the triangle still holds.

## An exception the page leaves out

The page says A&#8323;B&#8323;C&#8323; *will be* similar to ABC. It can instead shrink to a single point. That happens exactly when `(1 &minus; &mu;) + &mu;a = 0`. For example, let the second blue triangle be the first one turned a quarter turn, and let the red triangles be half squares with the right angle at corner 3, turned the matching way: all three of A&#8323;, B&#8323; and C&#8323; land on the centre of the turn. A half turn with X&#8323; at the middle of X&#8321;X&#8322; does the same. A point has no shape, so the claim, and the symmetric one for the red triangles, needs the words "unless it collapses to a point". Otherwise the checks confirmed every claim.

## What the applet does when you drag

With ABC highlighted, the corner you move changes the shape of its own blue triangle, and the same corner of the other two blue triangles moves to copy it; nothing else moves, and the red shape survives untouched. With 123 highlighted the roles swap. The port keeps that rule and the starting picture. It differs in a few places: dragged dots stay on the board (copied dots may still leave it); where the applet would divide by zero, because the two other corners of the highlighted triangle sit on each other, the move is refused, as is one that would fling a copy enormously far away; exactly flat triangles, which could give the applet an undefined angle, work; and there is a new Reset button and a readout of the angles.

:::tip
Choose 123 and drag A&#8321; until A&#8321;A&#8322;A&#8323; is nearly flat. The three red triangles flatten together, and the blue ones still match.
:::
