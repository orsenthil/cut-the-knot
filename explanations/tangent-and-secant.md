---
game: Move the three corners of a triangle and watch two pieces from A that always come out the same length; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Tick the boxes to show names, angle marks or the matching pieces.
---

A line that just touches a circle and a line that cuts it twice can hide an exact equality. Drag the corners and the two pieces cut off from A still match: the test confirmed `AX = AY` on more than two thousand different triangles.

## The figure and its claim

The [tangent](wiki:Tangent) at `A` meets the line through `B` and `C` at `T`. The [bisector](wiki:Angle_bisector) of the angle at `T` meets `AB` at `X` and `AC` at `Y`. The applet labels the pieces `AX` and `AY` with one tick each when "Show conclusion" is on, and the test found them equal in every usable figure. The page says this makes "triangle XTY is isosceles". That is a slip: it is triangle `AXY` that is isosceles, with base angles `∠AXY = ∠AYX`; `TX = TY` fails in most figures (in the opening one, about 211 units versus 282).

## The angle that does not change

The key fact is the tangent-chord angle: the angle between `AT` and the chord `AB` equals an [inscribed angle](wiki:Inscribed_angle) standing on that chord, so `∠BAT = ∠ACB`. Both are half the angular measure of arc `AB` that does not contain `C`. The page states this without a condition; the test found it needs one. When `B` is the nearer intersection of the secant with the circle, the equality holds exactly. When `T` lies beyond `C`, the ray `AT` gives the supplement, `∠BAT + ∠ACB = 180°`. The claim `∠ADB = ∠ACB` needs a similar condition: the two inscribed angles are equal when `C` and `D` are on the same arc, supplementary otherwise.

## Chasing the rest of the angles

The two angles at `T` in triangles `AXT` and `CYT` are equal, so by angle sums `∠AXT = ∠CYT` exactly when `∠XAT = ∠YCT` (that is, `∠BAT = ∠ACB`). This makes the base angles of `AXY` equal and so `AX = AY`. The page adds that those base angles are supplementary to `∠AXT` and `∠CYT`. That, too, depends on how `T`, `X` and `Y` are ordered: sometimes the angles are supplementary, sometimes they are equal (the rays from `X` or `Y` point the same way). Both versions occur, and the test checked the correct one in each case.

## The diameter argument

Let `D` be the point opposite `A` on the circle. Then `AD` is a diameter, so `AD ⟂ AT` and triangle `ABD` is right at `B`. Hence `∠BAD + ∠ADB = 90°`, and because `∠ADB = ∠ACB` on the same arc, `∠BAD + ∠ACB = 90°`; the test confirmed both. The page's last step, that `∠BAD` is complementary to `∠BAT`, holds when the ray `AB` lies between `AD` and `AT`; in the other configurations the two angles are not complementary. When `AB = AC` the tangent is parallel to `BC`, so `T` is at infinity and the applet draws nothing; three collinear corners give no circle at all.

:::tip
Tick "Show premise" and "Show conclusion", then drag `B` towards the position where `AB = AC`: `T` flies off and the figure disappears, just as in the original applet.
:::
