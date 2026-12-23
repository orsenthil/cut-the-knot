---
game: "Two half circles inside a big circle touch at the point P: see how much room they fill as P moves. There is nothing to win or lose."
howToPlay: Drag sideways on the picture, or select P and press the left and right arrow keys. Tick the boxes to see a hint or the names of the points.
---

Two parallel [chords](wiki:Chord_(geometry)) AB and CD of a circle carry two [half-discs](wiki:Semicircle) that touch at a point P of the diameter crossing both chords at right angles. However you slide P, the two half-discs have together exactly half the area of the whole circle. The result was published by Andrew K. Jobbings in 2011.

## The hint: four equal triangles

Call the radii of the half-discs `a` (on AB) and `b` (on CD), and let M and N be the midpoints of the chords. The half-discs touch at P, so `MP = MA = MB = a` and `NP = NC = ND = b`. So AMP and CNP are right triangles with two equal sides, and the dashed lines APD and BPC make 45&deg; with the diameter: they cross at right angles. (The angles APB and CPD are right too, by [Thales's theorem](wiki:Thales%27s_theorem).)

The angle between two crossing chords is half the sum of the two arcs it cuts off. Here that angle is APC = 90&deg; and its arcs AC and BD are mirror images, so each is 90&deg;. So the angles AOC and BOD at the centre are right, the angles MOB and NOD add to 90&deg;, and the triangles BMO and OND are equal. That gives `MO = b` and `NO = a`.

## Half the area

Triangle BMO has legs `a` and `b` and its long side is the radius `R`. By the [Pythagorean theorem](wiki:Pythagorean_theorem):

> `a&sup2; + b&sup2; = R&sup2;`, so `&pi;a&sup2;/2 + &pi;b&sup2;/2 = &pi;R&sup2;/2`

There is also a way round the angles. Let the chords be `u` and `v` away from O, on opposite sides. Touching means `u + v = &radic;(R&sup2; &minus; u&sup2;) + &radic;(R&sup2; &minus; v&sup2;)`. The choice `v = &radic;(R&sup2; &minus; u&sup2;)` works, and no other can, because `v &minus; &radic;(R&sup2; &minus; v&sup2;)` only grows as `v` grows.

## Whole circles and two lunes

Complete each half-disc to a whole circle. The two circles have area `&pi;a&sup2; + &pi;b&sup2; = &pi;R&sup2;`, the same as the big one, and they do not overlap. So the part of the big circle that they leave bare equals the part of them that sticks out. The bare part looks like a bent [arbelos](wiki:Arbelos); the parts sticking out are two [lunes](wiki:Lune_(geometry)). This is the "carpets" argument, and it is right. One step further than the original page: the two lunes together have area `2ab`, exactly the area of the four hint triangles.

## Checking the original page

The logic test confirmed `MN = a + b`, the right angles APB, CPD, AOC and BOD, `MO = DN = b`, `NO = BM = a`, the half area and the carpets claim. Two lines of the original proof are slips. It says the angles APD and BPC are 90&deg;, formed by the lines AC and BD; in its own figure A, P and D lie on one straight line, and the right angles are APC and BPD, formed by AD and BC. And the equal triangles it calls CMO and OND should be BMO and OND.

The point names and the starting picture here are those of the original applet. The percentages under the picture and the Reset button are new.

:::tip
Push P to one end of the diameter. One half-disc shrinks to nothing: what has the other one become? Then find where the two lunes are largest.
:::
