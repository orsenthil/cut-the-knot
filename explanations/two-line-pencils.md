---
whatItShows: Two pencils of lines turn around two points, and the crossing of each matching pair lights up. Do the crossings trace a circle or a hyperbola?
howToPlay: Pick Circle or Hyperbola, slide the number of lines or the shift, or drag the two points. Every control also works from the keyboard.
---

Two points and two families of straight lines, one family through each point: that is a pair of [pencils](wiki:Pencil_(mathematics)). Line `i` of the first pencil is matched with line `i` of the second, and the point where a matched pair crosses is highlighted. The highlighted points are never scattered: they all lie on one curve, and the two modes show the two cases.

## Two pencils, evenly spaced

Each pencil holds `N` lines, a full turn spread evenly: neighbours differ by `360&deg;/N`. In Circle mode the second pencil is turned `Shift` extra steps, so a matched pair always keeps the angle `&delta; = Shift &middot; 360&deg;/N` between its two lines. In Hyperbola mode the second pencil turns the other way: line `i` sits at `(N + Shift &minus; i) &middot; 360&deg;/N`. Matching line by line is a 1-1 correspondence that preserves the [cross-ratio](wiki:Cross-ratio) of four lines, and the crossings of two such pencils always lie on a [conic](wiki:Conic_section) through the two vertices. The applet fixed the two vertices 200 units apart; here they can be dragged, and everything below holds for any distance.

## &ldquo;Circle&rdquo;: why the crossings are concyclic

In Circle mode the angle between the lines of a matched pair is always `&delta;`. So in the triangle `F&#8321;PF&#8322;` the angle at `P` is `&delta;` or its supplement `&pi; &minus; &delta;`, depending on which arc of the curve `P` is on. A point that sees a fixed segment under a fixed angle lies on a circle through the ends of the segment: this is the [inscribed angle](wiki:Inscribed_angle) theorem. The circle has radius `c / sin &delta;`, where `c = F&#8321;F&#8322;/2`; when `&delta; = 90&deg;` it is the circle with `F&#8321;F&#8322;` as diameter.

The original page argues that the base angles of the triangle have a fixed sum, hence the third angle is constant. Measured as ordinary angles the sum takes two values, `&delta;` and `&pi; &minus; &delta;`; the fixed quantity is the directed angle. The logic test checks the stronger, honest statement over every setting: all crossings lie on one circle through `F&#8321;` and `F&#8322;`, and the angle at each is `&delta;` or its supplement.

## &ldquo;Hyperbola&rdquo;: the conic behind the dots

Put `F&#8321;` at the origin and `F&#8322;` at `(d, 0)`, and a crossing at `P = (X, Y)`. The two line angles satisfy `&theta; + &phi; &equiv; C = (N + Shift) &middot; 360&deg;/N` (mod 180&deg;). With `k = tan C`, `tan &theta; = Y/X` and `tan &phi; = Y/(X &minus; d)`, so

> `tan(&theta;+&phi;) = Y(2X&minus;d) / (X(X&minus;d) &minus; Y&sup2;) = k`

which rearranges to `kX&sup2; &minus; 2XY &minus; kY&sup2; &minus; kdX + dY = 0`. Multiplying by `cos C` gives the finite form `sin C (X&sup2; &minus; Y&sup2; &minus; dX) &minus; cos C (2XY &minus; dY) = 0`. Its quadratic part has `B&sup2; &minus; 4AC = 4(cos&sup2;C + sin&sup2;C) = 4 &gt; 0`, and a positive discriminant is exactly what makes the curve a [hyperbola](wiki:Hyperbola). Both vertices satisfy the equation. When `2&middot;Shift/N` is a whole number, `sin C = 0` and the hyperbola collapses into the two lines `Y = 0` and `2X = d`; the test checks that this happens in exactly those cases and no others.

The page embeds the applet with parameters (`NumToDraw`, `Rate1`, `Rate2`) that its code never reads: leftovers from the animated lighthouse applet on the companion page. They change nothing here.

:::tip
Set 40 lines and shift 10: matched lines are perpendicular, so the circle is the one with `F&#8321;F&#8322;` as its diameter. Then switch to Hyperbola and set the shift to half the number of lines to watch it flatten into two straight lines.
:::
