---
whatItShows: A big half-circle holds two smaller ones, with round shapes tucked beside the join that always match in size.
howToPlay: Drag the three dots along the bottom line, or focus one and use the arrow keys. Press a button to centre the middle dot or start again, and tick the box to see the names.
---

Move the middle dot and every circle changes size. Yet two different circles always come out the same: the one drawn on the upright through the join, and the smallest one that fits around Archimedes' two circles. Why?

## The arbelos and its twins

The big semicircle has diameter `AB`; the two small ones have diameters `AC` and `CB`. Write their radii as `r1` and `r2`. The [arbelos](wiki:Arbelos) is the crescent left over, and the big radius is `r = r1 + r2`. Let `C` be the join and `D` the top of the upright through it.

Proposition 5 of the [Book of Lemmas](wiki:Archimedes) gives two equal circles on either side of `CD`. Each touches the upright, its own small arc and the big arc. Their common radius is

> `t = r1 &times; r2 / (r1 + r2)`

The logic test checks all three [tangencies](wiki:Tangent) and the equal radii at 1001 positions of `C`.

## The brother on CD

The upright `CD` reaches the big arc, so `CD&sup2; = AC &times; CB = 4 r1 r2`. Proposition 4 says the circle with diameter `CD` has the [area](wiki:Area) of the arbelos. Indeed, the arbelos occupies half the difference of the full discs:

> `&frac12;&pi;(r&sup2; &minus; r1&sup2; &minus; r2&sup2;) = &pi; r1 r2 = &pi;(CD/2)&sup2;`

So the radius of this "big brother" is `CD/2 = &radic;(r1 r2)`, wherever the join sits.

## The brother's twin

The two twins have equal radii `t`, so the smallest circle around both is centred halfway between their centres. If their centres are `d` apart, that circle's radius is `t + d/2`. Squaring the centre-to-centre distance and using `t = r1 r2 / r` gives

> `(t + d/2)&sup2; = r1 r2`, so `t + d/2 = &radic;(r1 r2) = CD/2`

That is the page's claim that the smallest enclosing circle is "equal to the big brother in all respects". The test confirms the same radius, diameter, area and circumference at 1001 positions of `C`, 1000 random drags and 201 mirrored pairs. Equal here means same size: the two circles sit in different places — the enclosing circle is centred between the twins, not at the middle of `CD`.

## About the original

The live cut-the-knot page still embeds the Java applet (500 by 400, with names switched off by default). This port keeps its three draggable points, its upright through `C` and its name checkbox. One applet detail is deliberately different: it built its `BigCircle` with radius `|AB|`, twice the radius of the arc it draws, so its Apollonius calculation made the circles `8/3` or more times too large and pushed them off the canvas. The check script transcribes that arithmetic instruction by instruction and compares it with the core; feeding the drawn radius into the same transcription recovers the twins and equal circles proved above. Its million-unit stand-ins for the upright are a harmless approximation.

:::tip
Press **C in the middle**, then drag `C` close to `A`. Watch the two red and blue circles keep the same radius and area while the dashed circle stays exactly as big as the one on the upright.
:::
