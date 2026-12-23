---
game: "Slide a point along a parallelogram's diagonal and watch the two pairs of triangles keep equal area; there is nothing to win or lose."
howToPlay: Drag the green point M along the dotted diagonal, or drag a corner left and right. You can also focus a point and use the arrow keys (Shift for bigger steps); tick names or hint to see more.
---

A diagonal cuts a [parallelogram](wiki:Parallelogram) into two matching triangles. Put `M` anywhere on that diagonal and join it to the two opposite corners: the four little [triangles](wiki:Triangle) always fall into two pairs with the same [area](wiki:Area). The Java applet paints one carpet red and the other blue; try moving `M` and see what stays true.

## Two pairs that match

The diagonal `BD` splits the parallelogram into triangles `ABD` and `CBD`. They are congruent, so the distances from `A` and from `C` to the line `BD` are equal: `AE = CF`. (The page's words here are a garbled multiple-choice exercise; the applet really drops perpendiculars from `A` and `C` to `BD`, which is why those two lengths match.)

> `area(AMB) = ½ · MB · AE = ½ · MB · CF = area(CMB)`
> `area(AMD) = ½ · MD · AE = ½ · MD · CF = area(CMD)`

The logic test checked both equations on 567 parallelograms at 21 positions of `M` each, as well as `AE = CF` and the fact that `E` and `F` really lie on `BD`. The page says "triangles AMD, CMB are shown to be equivalent" — that is a slip for `AMD, CMD`. At the starting position, `AMD` has area 5,760 and `CMB` has 8,640 square board units; they match only when `M` sits at the middle of the diagonal.

## Sliding M does not change the match

Take two positions `M` and `M'` on the diagonal. Triangles `MM'A` and `MM'C` share the base `MM'` and have the same altitude, so they are equal. At the crossing of the two diagonals all four triangles are equal. Moving from one place to the other adds the little triangle on one side and subtracts the same area on the other: `area(AM'B) = area(AMB) ± area(MM'A)`, while `area(CM'D) = area(CMD) ∓ area(MM'C)`. The test checked this for 36 pairs of positions, including which sign goes with which triangle.

## Why the two carpets balance

The applet colours `AMB` and `CMD` red, and `AMD` and `CMB` blue. At the start the red pair covers `8,640 + 5,760 = 14,400` square units and so does the blue pair: each is exactly half of the parallelogram's `28,800`. One red and one blue triangle are large, the other two are small. Ticking *hint* draws the perpendiculars `AE` and `CF` that explain the equal heights.

## Off the diagonal

The page's closing sentence says `M` may roam anywhere inside the parallelogram, but read literally that would mean each pair still matches, which is false. The linked generalization (ParaCarpets1) says what is really true: for any interior point, `area(AMB) + area(CMD) = area(AMD) + area(CMB) = area(ABCD)/2`. The test checked that on 2,000 interior points and found the individual pair equality broken in nearly all of them. This applet keeps `M` on the diagonal, where both the pair equalities and the carpet sums hold. Two faithful quirks: the four corners only slide sideways, and if `A` is dragged past `B` the drawn labels `A`/`B` and `C`/`D` exchange their x positions; `M` then sits on the other diagonal, so the matching pairs become `AMB/AMD` and `CMB/CMD`, and the readout says so. The applet has no reset, so the Reset button added here restores the opening picture and keeps the two checkboxes.

:::tip
Drag `M` almost to `B`, then tick *hint*: one red and one blue triangle nearly vanish while the two carpet totals still match.
:::
