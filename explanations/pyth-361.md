---
game: "A triangle has a square built on each side, and the two smaller squares are cut into coloured pieces. There is nothing to win or lose: the pieces refill the biggest square exactly when the corner at B is square."
howToPlay: Drag the round points A, B and C, or focus one and use the arrow keys. Press Reset to put the triangle back.
---

This is J. E. Böttcher's dissection proof of the [Pythagorean theorem](wiki:Pythagorean_theorem), proof #36 in Bogomolny's collection, in the variant S. K. Stein gives in *Mathematics: The Man-Made Universe*, p. 74 (the other variant is [Böttcher's Dissection](../pyth-36/)). The [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Bottcher.shtml) embeds the Java applet at 500×380 and says nothing more, so the statements below are read out of the applet's code and checked in the logic test.

## Three squares on one triangle

Write `a = BC`, `c = AB` and `b = CA`. A keeps its row and C keeps its column, so the [angle](wiki:Right_angle) at B is right exactly when B sits where that row and column cross; then `b` is the [hypotenuse](wiki:Hypotenuse) and the theorem is `b² = a² + c²`. The squares are erected outward with quarter turns (the applet's `Rotate`); the logic test checked that each one really has four equal sides and square corners over 1,600 right triangles, with a worst error below `10⁻¹²`.

## Where the cuts go

With the right angle at B, the point `L16 = A + C − B` is the fourth corner of the rectangle on AB and BC, so `A–L16` is parallel to BC and `C–L16` parallel to AB. The [triangle](wiki:Triangle) `A–C–L16` inside the CA square therefore has the same two legs as ABC. Lines through `L16` and `L15 = L5 + B − C` cut the CA square into eight triangles, and the lines `C–L3`, `A–L8`, `B–L10`, `B–L11` and `L7–L14` cut the two leg squares into four triangles each. The names are the applet's own local variables; the port kept its construction line for line.

## Why the pieces prove it

The eight triangles in the CA square tile it, so their [areas](wiki:Area) add to `b²`, and the eight cut from the leg squares tile those, so theirs add to `a² + c²`. That alone proves nothing. The picture's real claim is sharper: when the angle at B is right, the blue and red pieces of the CA square have together the area of the BC square, and the green pieces and the yellow pieces separately have the areas of their counterparts cut from the AB square. The logic test checked this for every leg pair up to 24 in eight orientations at three board positions (13,824 right triangles): the worst relative error was under `10⁻¹¹`, floating-point rounding. The coloured material in the big square is therefore exactly the material of the two leg squares, which is Böttcher's [dissection](wiki:Dissection_puzzle) and gives `a² + c² = b²`.

## Why the corner must stay square

Off the right angle the identity collapses: in 500 random triangles with a skewed angle at B, the blue+red area missed `BC²` by at least 1.2% and the green+yellow area missed `AB²` by at least 0.8%. A and C cannot break the angle – A keeps its row and C its column – so only B can, and the green corner at B shows when the picture is a proof. Press Reset to put it back.

:::tip
Drag B far away and watch the coloured areas stop matching; then press Reset and drag A and C to make a longer or shorter right triangle – the match survives every shape.
:::
