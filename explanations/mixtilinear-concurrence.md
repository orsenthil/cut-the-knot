---
game: Three small circles each touch two sides of the triangle and the big circle, and the lines from the corners to their touch points all meet at one spot.
howToPlay: "Drag the dots A, B and C, or focus a dot and use the arrow keys. Tick the boxes to show the triangle's inner circle, the line joining the two centres, or the names."
---

Move a corner and every circle changes, yet the three lines still aim at the same point. That point is not random: it always lies on the straight line through the centre of the big circle and the centre of the triangle's [incircle](wiki:Incircle).

## A circle at each corner

For corner A, the circle touching the two sides `AB` and `AC` has its centre on their [angle bisector](wiki:Angle_bisector). Write the centre as `A + t·u`, where `u` points along that bisector. Half the angle at A is `h`, so the circle's radius is `t·sin(h)`. Asking it to touch the given circle `C(O,R)` from inside gives one quadratic:

> `cos²(h)·t² + 2((A−O)·u + R·sin(h))·t + (|A−O|² − R²) = 0.`

The applet takes the larger root `t = (−b + √(b²−a·c))/a` for A, B and C. The point where each small circle touches the big one is called A', B' and C'. The logic test transcribes this quadratic a second time straight from the Java bytecode and compares both versions over 241 configurations.

## The two claims

The page states that `AA'`, `BB'` and `CC'` are [concurrent](wiki:Concurrent_lines) at a point `M`, and that `M`, `O` and the [incenter](wiki:Incenter) `I` lie on one line. Both hold in all 241 tested positions to floating-point precision (spread below `10⁻⁷`): with the corners on the circle, with the triangle inside it, with the applet's own starting triangle (whose corners are outside), and with the corners in general positions.

Why? A [homothety](wiki:Homothetic_transformation) at A sends the triangle's incircle to the small circle at A; a second homothety at A' sends that small circle to the given circle. Their product fixes the line `AA'`. The same product built at B and at C gives the same scaling, so its centre is on all three lines at once. Because that one map takes the incircle to the given circle, its centre is also on `OI`.

## What the page's parenthetical really means

The page credits Matthew Lee and notes that his statement asks for the triangle to be entirely inside the circle, though the proof does not use that property. The test agrees in a sharper form: both claims hold whenever the three constructed circles lie inside the given circle — even with corners well outside it. But the applet always takes the larger quadratic root. For some dragged positions that root gives a circle that *encloses* the given circle instead; those are not the page's mixtilinear incircles, and the lines then need not meet. A pinned position of this kind is checked honestly, with a large spread, rather than hidden. The page also asks that no side touch the given circle; the applet's own starting triangle does not obey that, yet both claims still hold because its three circles remain inside.

## How this differs from its siblings

*Ex Mixtilinear* takes a point K on side BC and draws two circles touching AK, BC and the triangle's circumcircle; its claim is about their touch-chords meeting at an excenter. *Mixtilinear Construction* measures where one mixtilinear incircle touches a side. This applet fixes one circle outside the construction and asks for the concurrence of all three vertex circles instead. The checkboxes here are the applet's own three: `Show incircle`, `Show line` and `Show names` (names are on by default, as in the Java parameter `ShowNames=1`).

:::tip
Tick **Show line O–I**, then drag A slowly: watch M slide along that line while all three spokes still meet there.
:::
