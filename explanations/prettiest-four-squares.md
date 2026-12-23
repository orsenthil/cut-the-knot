---
game: Four squares are hinged together; make the three marked points fall on one line and see how the two marked squares compare.
howToPlay: Drag a blue point, or focus it and press the arrow keys (Shift for bigger steps). Press Show names or Show hint to reveal more, and Reset to start again.
---

This is a [sangaku](wiki:Sangaku), a wooden tablet hung in a Japanese shrine in 1826. Its question is short: with the four squares hinged like this, how do the sides of squares BEKH and KINS compare once A, B and C lie on one line? The live cut-the-knot page has replaced the old Java applet with a GeoGebra model; an archived 2008 copy of the page still embeds `CODE=PrettiestFourSquares`, and this port follows that applet's construction and switches.

## The answer, and what the test found

The side of `KINS` is exactly twice the side of `BEKH`; its diagonal is twice theirs too, so its area is four times as large. The logic test checks this on 5,000 randomly hinged positions: the largest side error stayed below `1e-8` board units, and the area ratio held to `1e-8` as well. A separate page on cut-the-knot states the same answer: "The diagonal of square KINS is twice that of square BEKH. The same relation holds for their sides."

One warning from the test: the applet's hint lamp only checks `|A.y - B.y| &lt; 1`. If B sits outside the span from A to C, the lamp still lights but the 2-to-1 rule is false. The port keeps that quirk and says so in the status line rather than claiming the relation for those positions.

## Why Bottema's theorem gives it

The centres U and V of the two outer squares, and the midpoint K of UV, are the heart of the proof. [Bottema's theorem](wiki:Bottema%27s_theorem) makes the triangles `ABU`, `KSU`, `BCV` and `IKV` right isosceles; the test confirmed all four on every sample. It also confirmed the two length identities `UV = SI` and `UV = 2KB`. When A, B and C are level with B between them, `UBV` is a right angle, so B lies on the circle with diameter UV and centre K. Hence `KB = KV = UV/2 = SI/2`. A diagonal of BEKH is `2KB`, and a diagonal of KINS is `SI`, so KINS has twice the diagonal — and twice the side — of BEKH.

## The 1827 solution in dashed lines

The other cut-the-knot page records the original answer: "Draw the three dashed squares; and contemplate the figure in detail." Press Show hint to see them. Square BEKH sits inside square UVTR, where `HV = KT` and `EU = KR`; the square around CHIY gives `HV = IQ`, so `KT = IQ`. Then `M = QT ∩ IK` is the midpoint of IK, and on the other side `L` is the midpoint of KS. The test checked `KM = KL = SL = IM`, the right angle `LKM`, the straight line `RKT`, and `KR = HT` on all 5,000 hinged positions. The congruent triangles that follow give `KM = KH`; since KM is half the side KI and KH is a side of BEKH, that is the 2-to-1 result again.

## A second sangaku, and two faithful quirks

The same cut-the-knot page adds a different sangaku about a length `d`. Applying the [law of cosines](wiki:Law_of_cosines) to two triangles gives `2d² = a² + c² - 2b²`, hence `d = √(&frac12;(a² + c² - 2b²))`. The page's plain-text rendering drops the radical sign, but the HTML shows it over the whole expression; the test verifies the square-root formula on 4,000 pairs. The port also keeps the applet's strict `&lt; 1` hint threshold and its rule that dragging either outer handle levels the other, even when that puts the hinge outside the pictured arrangement. If the two outer handles have exactly the same x coordinate, the applet would keep stale references; this port simply takes the first handle as A.

:::tip
Try dragging B onto the level line, pressing Show hint, and then dragging B past A: the hint stays on, but the two squares no longer have a 2-to-1 side ratio.
:::
