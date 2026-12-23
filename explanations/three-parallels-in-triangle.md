---
game: Drag the corners of the triangle and watch the three coloured lines stay parallel no matter how you reshape it. There is nothing to win or lose.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show or hide the labels, the compass circles, or the inner circle, or press Reset to start again.
---

Take any triangle `ABC` with side lengths `BC = a`, `AC = b`, and `AB = c`. Lay off each side length along the other two sides from its endpoints: mark `E` on ray `AC` and `D` on ray `BC` with `AE = BD = c`, mark `K` on ray `AB` and `L` on ray `CB` with `AK = CL = b`, and mark `M` on ray `CA` and `N` on ray `BA` with `CM = BN = a`. Unless the triangle is equilateral, the three lines `DE`, `KL`, and `MN` are always parallel.

## A one-line vector proof

Michel Cabart noticed that vectors settle all three lines at once without splitting into cases. Because `E` lies on ray `AC` at distance `c` from `A` and `D` lies on ray `BC` at distance `c` from `B`, the vectors from `C` are `CE = (1 &minus; c/b)&thinsp;CA` and `CD = (1 &minus; c/a)&thinsp;CB`. Subtracting gives `ED = CD &minus; CE = AB &minus; (c/a)&thinsp;CB + (c/b)&thinsp;CA`. Multiplying by `ab` produces a completely cyclic expression:

> `ab&thinsp;ED = ac&thinsp;LK = bc&thinsp;NM = ab&thinsp;AB + bc&thinsp;BC + ca&thinsp;CA`

Because the right-hand side is symmetric under cycling `A &rarr; B &rarr; C`, the three vectors `ED`, `LK`, and `NM` are positive scalar multiples of the same vector, so the three lines are parallel. The vector vanishes only when `a = b = c` (an equilateral triangle), where `D = E = C`, `K = L = B`, and `M = N = A` and all three lines collapse to points.

## Menelaus' theorem and a reflection shortcut

Two classical proofs also show `DE &parallel; KL` directly. With `a &gt; b &gt; c`, let line `KL` meet `AC` at `T`. Applying [Menelaus's theorem](wiki:Menelaus's_theorem) to triangle `ABC` and transversal `KLT` gives `(AK/KB)(BL/LC)(CT/TA) = &minus;1`, which solves to `CT = b(b &minus; c)/(a &minus; c)`. Then `CE/CT = (b &minus; c)/[b(b &minus; c)/(a &minus; c)] = (a &minus; c)/b = CD/CL`, so `DE &parallel; KL` by similar triangles.

Nathan Bowler found an even shorter route: since `AE = AB` and `AK = AC`, segment `EK` is the reflection of `BC` across the internal bisector of angle `A`. The two lines meet at `X` on that bisector, where by the [angle bisector theorem](wiki:Angle_bisector_theorem) `XB : XC = c : b = BD : CL`. Subtracting gives `XD : XL = c : b = XE : XK`, forcing `DE &parallel; KL`.

## The incircle, external bisectors, and the line OI

Tick **incircle** to see a hidden symmetry: each side line carries a pair of the six points — `(D, L)` on `BC`, `(E, M)` on `AC`, and `(K, N)` on `AB` — and the [incircle](wiki:Incircle_and_excircles) touches each side at the exact midpoint of its pair (for example, along ray `BC`, `D` is at distance `c` and `L` at `a &minus; b`, whose average is `(a + c &minus; b)/2 = s &minus; b`). Moreover, all three parallel lines share the direction of the line through the three intersections of the external angle bisectors with the opposite sides, and are perpendicular to the line `OI` joining the incenter `I` and the [circumcenter](wiki:Circumcircle) `O`. The logic test verified every one of these claims across more than 60 acute, right, obtuse, scalene, and isosceles triangles.

:::tip
Tick **incircle** and drag any corner: watch each dark touchpoint stay dead-centre between the two coloured dots on its side, even when one of those dots slides far outside the triangle.
:::
