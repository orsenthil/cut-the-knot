---
game: A short bar turns inside two rings and paints a red piece of the space between them; there is nothing to win or lose.
howToPlay: Drag the round handle on the small circle to turn the bar, or focus it and press the arrow keys (Shift for bigger steps). Move the three sliders to change the two sizes and the turn, and press Reset to start again.
---

A bar of fixed length turns while one end slides along a small circle and the other stays on a bigger one. The red patch it leaves behind has the same area as a plain sector of a circle drawn from the bar's length. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PythFromRing.shtml) still embeds this Java applet and its whole explanation, so every claim below was checked against that text and the applet's bytecode; the live page has not changed.

## The triangle hidden in the rings

The end of the bar on the small circle is a point of tangency: the bar is at right angles to the radius drawn there. So the two radii and the bar make a [right triangle](wiki:Right_triangle) with legs `a` and `b` and hypotenuse `c`, giving

> `c² = a² + b²`.

The logic test checked this on all 38,316 settings of the two size sliders. The [annulus](wiki:Annulus_(mathematics)) between the circles therefore has [area](wiki:Area) `π(c² − a²) = πb²`, and that identity also held on every one of those settings.

## What the turning bar sweeps

Each tiny instant of the turn adds a wedge of area `½b² dθ`: sliding along the bar does not add area, only the rotation about its trailing end does. After a turn of `θ` radians the swept piece has area

> `½b²θ = ½(c² − a²)θ = ½πb² × (θ/π)`,

which is both the matching ring sector and the sector of a circle of radius `b` through the same angle. The test measured the swept boundary independently with a shoelace/Green's-theorem sum on 2,400 cases (including `θ = 0` and a full turn) and the relative error stayed under `2 × 10⁻⁴`; the full turn gives exactly `πb²`. The page quotes Mark Levi's sliding-and-rotating picture as a heuristic and says plainly that it is not a proof; the [calculus](wiki:Calculus) sentence above is the same calculation written out. The page's [Pythagorean theorem](wiki:Pythagorean_theorem) would then follow if the swept-area equality were proved without using the theorem first.

## The other annulus on the page

The page also describes a chord of a circle of radius `R`, cut by a point `P` into lengths `a` and `b`. As the chord glides, `P` runs around a concentric circle of radius `r`, and the annulus has area `πab`, whatever `R` is. A diameter through `P` is split into `R + r` and `R − r`, so the [intersecting-chords theorem](wiki:Intersecting_chords_theorem) gives

> `ab = (R + r)(R − r) = R² − r²`, &nbsp; hence &nbsp; `πab = πR² − πr²`.

This is a case of [Holditch's theorem](wiki:Holditch%27s_theorem). The test checked it on 10,000 chords and also simulated the chord's motion: the distance from the centre to `P` stayed `sqrt(R² − ab)` at every position. In the special case `a = b` this becomes `πa²`, the same shape as the ring above.

## Small faithful details

The applet has just three integer scrollbars: `A` from 0 to 205 starting at 50, `B` from 0 to 185 starting at 100, and the turn `S` from 0 to 370 degrees starting at 0. That last maximum goes ten degrees past a full turn, so the red piece can overlap itself. The applet draws the big circle with radius `round(sqrt(a² + b²))` rather than the exact value: this changes the outlined ring's area slightly whenever the hypotenuse is not a whole pixel. It also allows `b = 0`, where the page's condition `a &lt; c` fails and there is no ring to sweep. Both quirks are kept here; the draggable turn handle and Reset are additions for touch and keyboard use. Wide settings carry the circles past the picture edge, exactly as they do in the original.

:::tip
Set b to about twice a, then drag the handle all the way to 360°: the red ring piece, the red sector on the right and the whole ring between the circles all agree on area πb².
:::
