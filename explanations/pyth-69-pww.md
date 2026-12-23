---
game: Move the corners of a right-angled triangle and watch three coloured triangles slide; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). Keep pressing Move to slide the triangles back and forth; Show names, Complete and Reset change what you see.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Pyth69PWW.shtml) still embeds this Java applet. Its whole explanation is three sentences: this is Proof 24 (or 69), suggested by Kevin "Starfox" Arima, and it works by sliding three triangles back and forth while you keep pressing Move. There is no formula on the page, so the claims below were checked against the applet's bytecode rather than copied from its text.

## The picture the applet builds

The applet fixes `A` and `B` at two corners, then meets two rays at `C`: one leaves `A` at 30 degrees and the other leaves `B` at 60 degrees. They meet at a right angle, because 30 + 60 = 90. Write `a = BC`, `b = AC` and `c = AB`. The logic test rebuilt `C` from the bytecode for 201 angles from 0.01 radians to just under 90 degrees and 3,000 random pairs of corners: the dot product of the two legs was zero in every case and `a² + b² = c²` held to within `1e-11` relative error (and `1e-12` when the corners were at least 8 pixels apart). That identity is built into the construction, so the sliding is needed to explain *why* squares on the sides have those areas.

Three squares stand on the sides. Three coloured copies of triangle `ABC` sit against them: yellow and pink against the two shorter squares, blue in the square on `c`. Pressing *Move* slides all three; pressing it again slides them back.

## Every slide is a translation

At frame `k` of a slide, the applet puts each corner of a copy at

> `V + (k / m) × (T − V)`, &nbsp; where &nbsp; `m = floor(|AB| / 4)` and `k = 0, 1, …, m`.

The three corner offsets are equal at every frame, so each copy is moved rigidly: its three sides stay `a`, `b`, `c` and its [area](wiki:Area) stays `ab/2`. The three [translations](wiki:Translation_(geometry)) are exactly the vectors `B − C`, `A − C` and `Ap − B`, whose lengths are `a`, `b` and `c`. The test compared its own transcription of the applet's frame formula with the core on 12,000 frames of 120 triangles in both directions, and checked rigidity on another 4,800 frames.

## Why the two small squares equal the big one

The black frame is the pentagon `A-B-Cq-Mq-Cp`. At one end of the slide it is filled by the two squares on `a` and `b` plus the three copies; at the other end it is filled by the square on `c` plus the *same* three copies. Since translating a copy does not change its area, the leftover areas must match:

> `a² + b² + 3(ab/2) = c² + 3(ab/2)`
> `⇒ a² + b² = c²`.

That is a [dissection](wiki:Dissection_puzzle) proof of the [Pythagorean theorem](wiki:Pythagorean_theorem): no similar triangles or algebra, just pieces that slide without turning. The test measured the frame's area on 5,000 right triangles and found it equalled both `a² + b² + 3ab/2` and `c² + 3ab/2` to within `1e-10` relative error.

## Faithful details and small deviations

Can you drag `C` freely? No: the applet holds it on the [circumcircle](wiki:Circumcircle) of `A`, `B` and `C`, which is why the angle at `C` stays right; dragging `A` or `B` instead rebuilds `C` from the remembered angle at `A`. If the turn of `A`, `B`, `C` flips, the applet swaps `A` and `B`. A near-collapse makes its line-intersection code return NaN and the canvas says "Please reload the applet"; this port shows the same message. Two faithful quirks stay: `m` is truncated, so a hypotenuse shorter than 4 makes the interpolation divide by zero, and *Complete* is a page parameter that is off here (it changes the opening corners and colours the other half of the rectangle blue). This port adds a Reset button, faint square outlines and keyboard handles for accessibility; it also lets you press Move again if you interrupt a slide, where the applet leaves Move disabled until reload.

:::tip
Press Move once and watch the three copies leave the two small squares empty; press it again and watch the big square appear instead. Then drag `C` around its circle to make the triangle long and thin and try both views.
:::
