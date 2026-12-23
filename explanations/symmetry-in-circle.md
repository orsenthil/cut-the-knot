---
game: A circle and four points hide a matching point; there is nothing to win or lose.
howToPlay: Drag the four named points, or focus one and use the arrow keys. Tick Show names for labels, or press New picture for a fresh circle.
---

Move the point C and the red circle swings around, but the amber point A prime never budges. Every circle through A that meets the big circle at a right angle goes through that same amber point. This is reflection in a circle, better known as [circle inversion](wiki:Inversive_geometry).

## A partner for every point

Let the circle have centre `O` and radius `R`. For any point `A` other than `O`, its partner `A&prime;` is on the line `OA`, and

> `OA &times; OA&prime; = R&sup2;`

So `A&prime;` is at distance `R&sup2; / OA` from `O`. The test checked that product on thousands of positions, including inside, outside and on the circle. The one exception is the centre itself: there is no partner at `O`. Some books say it goes to a point at infinity, but that is not the same point at infinity where parallel lines meet.

## Why the red circle always finds it

The red circle goes through `A` and `C` and just touches the big circle at `C`. Its centre therefore lies on the tangent at `C`, which makes the two circles [orthogonal](wiki:Orthogonality): `OG&sup2; = R&sup2; + rho&sup2;`. A line from `O` touching the red circle at `C` gives `OC&sup2; = OA &times; OA&prime;`. Since `C` is on the big circle, `OC = R`, so the product never changes and `A&prime;` cannot move. If `A`, `O` and `C` line up, the red circle opens into a straight line through them; the test checked that case too. Drag `C` right onto that line to see it.

## Swapping inside and outside

A point inside the circle has a partner outside it, and the other way round; a point on the circle is its own partner. Doing the swap twice brings you back where you started, which is why the two points are called symmetric in the circle. The number `R&sup2;` is called the [power of inversion](wiki:Power_of_a_point). The test also checked that circles orthogonal to `t` and lines through `O` are unchanged as whole shapes, even though their points move.

## What the test really checked

The page says Steiner invented inversion around 1830; that is a fact about history, not something the code can test. Its mathematical claims were tested two ways: a second transcription of the applet's own drawing method, using its line-intersection formula, and an independent complex-number formula `A&prime; = R&sup2; / conjugate(A &minus; O)`. Both agreed on thousands of placements. The live cut-the-knot page now shows a GeoGebra picture instead of the old Java applet, but its explanation is the one this page follows.

:::tip
Put A very close to O: its partner shoots far away. Then drag R and watch both partners move along the same line.
:::
