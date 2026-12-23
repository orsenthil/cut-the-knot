---
game: "This is a picture to explore: a square sits on each side of a four-cornered shape, and two lines join the middles of opposite squares."
howToPlay: Drag the corners A, B, C and D, or pick one and use the arrow keys (Shift for bigger steps). What stays true about the two blue lines?
---

Build a square on every side of a four-cornered shape, all on the same hand as you walk round A, B, C, D. Join the centres of opposite squares. The two blue segments are always equally long and always at right angles, however you pull the corners. This is [Van Aubel's theorem](wiki:Van_Aubel%27s_theorem).

## One quarter turn about the middle of AC

Let M be the midpoint of AC. The squares on AB and BC share the corner B, and the [Finsler&ndash;Hadwiger theorem](wiki:Finsler%E2%80%93Hadwiger_theorem) says that `MO&#8321;` and `MO&#8322;` are equal and at right angles. The squares on CD and DA share the corner D, so `MO&#8323;` and `MO&#8324;` are too. Both pairs turn the same way. So one quarter turn about M carries O&#8322; to O&#8321; and O&#8324; to O&#8323;, and therefore carries the whole segment O&#8322;O&#8324; onto O&#8321;O&#8323;. That is both facts at once.

## The same thing in numbers

Treat the points as [complex numbers](wiki:Complex_number) on the screen, with the imaginary axis pointing down, so that multiplying by `i` is a quarter turn clockwise. The centre of the square on AB is `O&#8321; = (A + B)/2 + i(B &minus; A)/2`, and the others follow the same pattern. With `u = C &minus; A` and `v = D &minus; B` for the diagonals of ABCD,

> `O&#8323; &minus; O&#8321; = ((1 &minus; i)u + (1 + i)v) / 2`
> `O&#8324; &minus; O&#8322; = &minus;i (O&#8323; &minus; O&#8321;)`

## When the lines vanish: a claim to correct

Because one segment is the other turned, they have no length together or not at all. The page says its argument "falls through" when a segment has no length; the turn about M above still works then, and only the right angle loses its meaning. The page goes on to say that both vanish exactly when the diagonals AC and BD are equal and perpendicular. That is only half right. The first formula is zero exactly when `v = i u`: BD must be AC given a quarter turn *clockwise* on the screen. If BD is AC turned the other way, the diagonals are still equal and perpendicular, but `O&#8323; &minus; O&#8321; = (1 &minus; i)u`, as long as AC times &radic;2. A plain square shows it: with its four squares pointing inward all four centres land in the middle, and with them pointing outward (walk the corners the other way round) O&#8321;O&#8323; is twice the side.

## Squashed shapes and a hidden square

Put two neighbouring corners together. The square between them shrinks to that point, and you get a fact about a triangle: the line from a corner to the centre of the square on the opposite side is equal and perpendicular to the line joining the other two centres. Put all four corners in a row and the centres become the tops of four half circles. In every case, the midpoints of the sides of O&#8321;O&#8322;O&#8323;O&#8324; are the corners of a square with side half of O&#8321;O&#8323; (a [Varignon parallelogram](wiki:Varignon%27s_theorem) of equal, perpendicular diagonals). The logic test confirmed these on every shape with corners on a 5 by 5 grid.

About this version: the original page no longer runs its applet, so the 400 by 250 size comes from the applet's own notes. The board here is larger so that the opening squares fit, corner names are added, and when two centres meet no long line is drawn through them (the applet drew an upright one).

:::tip
Press Reset. Pick corner B and press Shift with the right arrow 12 times. Pick D and press Shift with the left arrow 22 times and Shift with the up arrow once. What happened to the blue lines?
:::
