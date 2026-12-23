---
game: A triangle has two equal sides, and a dot can slide along its bottom. The dot&rsquo;s two distances change, but their total does not.
howToPlay: Drag the dot along the bottom, or focus it and use the arrow keys. Drag the corners to reshape the triangle, and turn the hint lines off and on.
---

Slide P along the base and watch the two coloured distances. One grows while the other shrinks, yet their total never changes. The total is a fixed length of the triangle itself, no matter where P sits between B and C.

## Two distances that trade places

Triangle ABC is [isosceles](wiki:Isosceles_triangle) with the two equal sides `AB = AC`, and P is on the base BC. Drop perpendiculars from P to the equal sides: `PS` meets AB at S, and `PT` meets AC at T. Near B, `PS` is almost nothing and `PT` is almost everything; near C the two have swapped. All the way across,

> `PS + PT = BT′`

where `T′` is the foot of the perpendicular from B to AC. So `BT′` is an [altitude](wiki:Altitude_(triangle)) of the triangle, a length fixed by the triangle alone. The status line shows both sides of this equality as you drag.

## The hint cuts the altitude in two

Turn the hint on. Through P draw the line parallel to AC; it meets AB at `A′`. Let `S′` be where this line crosses `BT′`. The green pieces are then exactly the two distances in disguise:

> `PS = BS′` &nbsp;and&nbsp; `PT = S′T′`, &nbsp;so&nbsp; `PS + PT = BS′ + S′T′ = BT′`.

`PT = S′T′` because `S′T′TP` is a rectangle: its sides along `PA′` and `AC` are parallel, and the other two sides are both perpendicular to AC. For the first equality, the right angles at S and S′ put B, S, P and S′ on one circle with diameter BP, and the chords `PS` and `BS′` subtend the equal base angles of the triangle. Triangle `BA′P` is isosceles too, with `BA′ = PA′`.

## An area proof

Join P to A. When P is on the base segment, the two smaller triangles exactly fill ABC, so their [areas](wiki:Area) add up:

> `area(ABP) + area(ACP) = area(ABC)`.

Write each area as `½ × base × height`. The heights from P to AB and AC are `PS` and `PT`, while for the whole triangle, using AC as the base, the height is `BT′`:

> `AB·PS/2 + AC·PT/2 = AC·BT′/2`.

Now the equal sides matter. Because `AB = AC`, that common length cancels and leaves `PS + PT = BT′` at once.

## When it holds, and the equilateral triangle

The equality of the sides is essential. This holds only when `AB = AC` and P is on the base segment between B and C: in a lopsided triangle the total genuinely changes as P moves, and beyond the ends of the base the two unsigned distances no longer add to `BT′`.

An [equilateral triangle](wiki:Equilateral_triangle) is the special case where all three sides are equal. For any point inside it, or on one of its sides, the three perpendicular distances to the sides add to the altitude. That is [Viviani&rsquo;s theorem](wiki:Viviani%27s_theorem), and the same area split proves it: the three small triangles fill the big one, and the common side length cancels. Outside the triangle the unsigned distances do not have this constant sum.

:::tip
Push P right up to B, then right up to C: at each end one distance vanishes and the other is the whole altitude. Then drag B to make the triangle wide and flat, and watch the total stay put.
:::
