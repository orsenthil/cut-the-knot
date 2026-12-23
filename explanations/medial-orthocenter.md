---
game: "This is a picture, not a game: three circles of the same size sit on the corners of a triangle, and the six places where they cross the dashed lines are all the same distance from one special point."
howToPlay: Drag A, B or C with a mouse or finger, or focus a dot and use the arrow keys. Slide the radius to make the circles bigger, and tick the boxes to see more.
---

Take any triangle `ABC` and draw three circles of the *same* radius, one about each corner. Join the midpoints of the sides to get the [medial triangle](wiki:Medial_triangle) `MaMbMc`. The circle about `A` cuts the line `MbMc` in two points `U` and `U&prime;`; the circle about `B` cuts `McMa` in `V`, `V&prime;`; the circle about `C` cuts `MaMb` in `W`, `W&prime;`. The claim is that all six points are the same distance from the [orthocenter](wiki:Orthocenter) `H`, so they lie on one circle with centre `H`. (The applet cuts the whole dashed line, not just the short side of the medial triangle, and so does this page.)

## Why the distances agree

The line `MbMc` is parallel to `BC` and halfway between `A` and it, so it crosses the [altitude](wiki:Altitude_(triangle)) from `A` at its midpoint `P`; call the foot of that altitude `D`. `U` and `U&prime;` are the same distance from `P` on either side, and `AU = r`. Right triangles on the altitude give

> `HU&sup2; = AU&sup2; &minus; AH &middot; HD = r&sup2; &minus; AH &middot; HD`

with the product taken as a signed length, so it still works when `H` lies outside the triangle. Now the three products `AH&middot;HD`, `BH&middot;HE` and `CH&middot;HF` (with `E` and `F` the other two feet) are equal: that is the "property of the orthocenter" the applet's page quotes. So `HU&sup2; = HV&sup2; = HW&sup2; = r&sup2; &minus; AH&middot;HD`, and the same for the primed points.

## Four points are enough, and the circles must be equal

The six points exist only when each circle really reaches its line: the circle about `A` cuts `MbMc` exactly when `r` is at least half of the altitude from `A`. For a small radius nothing is cut, as at the start of this page. The applet's note says a circle exists even when only four points are available, and that is right: two circles already give four points, and each is at distance `&radic;(r&sup2; &minus; AH&middot;HD)` from `H`. With only one circle the two points are trivially the same distance from `H` and the applet draws no circle (the two boxes grey out). The word "equal" matters too: give the circles different radii and the distances to `H` differ.

## What was checked, and what the page's proof gets wrong

The logic test tries 1,200 triangles with every whole radius from 0 to 200, and 15,000 random ones, and compares everything with a second transcription of the applet's code. The six (or four) distances agree to a millionth, the equation above holds at every point, the three products agree, `H = A + B + C &minus; 2O` holds with `O` the circumcenter, and a circle reaches its line exactly at half the altitude. The proof on the original page has slips that this page does not repeat: it calls the midpoint of the altitude "`B`" where it means `P`; it writes `PU&sup2; = PU&prime;&sup2; = AU&sup2; &minus; PU&sup2;` where the right side should be `AU&sup2; &minus; AP&sup2;`; and it writes `AH (DP &minus; HP)` where the product is `AH &middot; HD`. The result is right; only the wording is off. Also, the applet starts with radius 50, which on a board this size is too small to reach any line, so nothing is cut until you slide the radius up. The original page now serves a different figure in place of the Java applet.

:::tip
Slide the radius until two circles just reach their lines: four points appear and the circle round `H` is drawn. Then tick "Show statement" and see that the six spokes from `H` are equal.
:::
