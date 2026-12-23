---
game: "This is a picture, not a game: drag the corners of a triangle and watch the squares and lines follow them."
howToPlay: Drag a corner with a mouse or finger, or focus a dot and press the arrow keys. Pick a view below, and tick “Show names” to see what each point is called.
---

Put a [square](wiki:Square_(geometry)) on each side of a triangle. The far sides of the squares meet in a second triangle. Grebe's surprising discovery is that matching corners of the two triangles are joined by three lines that pass through one point. Drag the corners below and see whether that ever fails.

## The page's claim, in its own words

The live [Grebe's Theorem page](https://www.cut-the-knot.org/Curriculum/Geometry/Grebe.shtml) now shows a GeoGebra picture instead of the Java applet; a [2006 archive of the page](https://web.archive.org/web/20060928034743id_/https://www.cut-the-knot.org/Curriculum/Geometry/Grebe.shtml) has the `Grebe` applet and its “Explanation” link. That link points to the Bride's Chair column, which states the claim exactly: “if the outer sides of Vecten's squares have been extended to form ΔA′B′C′, then the latter is similar, in fact homothetic, to ΔABC. The center of homothety is known as Lemoine's point or (in Germany) as Grebe's point.” This port keeps that forward construction. This is different from *From Grebe*, where you drag A′B′C′ and try to rebuild the original triangle.

## Where the common point sits

The meeting point `K` is the [symmedian point](wiki:Symmedian_point): in [barycentric coordinates](wiki:Barycentric_coordinates_(mathematics)) it is `a&sup2; : b&sup2; : c&sup2;`, where `a = BC`, `b = CA` and `c = AB`. The column adds that “for K the distances to the sides of ΔABC are proportional to the sides themselves”. Both statements hold in the check: the reflected-median construction used by the applet agrees with the closed form, and `d(K, BC)/a = d(K, CA)/b = d(K, AB)/c`. The lines `AA′`, `BB′` and `CC′` really do concur at `K`. That is why the old German name “Grebe's point” is another name for the Lemoine point.

## How much bigger is the new triangle?

The two triangles are related by a [homothety](wiki:Homothety) centred at `K`: `A′ = K + r(A &minus; K)`, and likewise for `B′` and `C′`. With `S = a&sup2;+b&sup2;+c&sup2;`, twice the signed area `D` and `r = (D &minus; S)/D`, the exterior winding gives `r = 1 + S/(2&middot;area)`. That factor depends only on the shape, not on where the triangle sits. One quirk of the old applet is kept here: the squares always turn the same way, so if you drag the corners so the triangle winds the other way, the squares lie inside it and `r` becomes negative.

## O and K are friends

The two van Lamoen buttons show what the column calls friendship. In “(OK)”, `O_a`, `O_b`, `O_c` are the [circumcentres](wiki:Circumcenter) of the flanks, the triangles `A CA BA`, `B CB AB` and `C AC BC`. Their triangle is homothetic to `ABC` from `K` with factor `(1+r)/2`, and `AO_a`, `BO_b`, `CO_c` pass through `K`. In “(KO)”, the circumcentre `O` of `ABC` joins the Lemoine points `K_a`, `K_b`, `K_c` of those flanks, and those three lines pass through `O`. Friendship is symmetric.

## What was checked

The logic test runs 35 checks: the opening triangle, eight hand-picked shapes and 500 random ones. In each case it checks the concurrence, the barycentric coordinates, the distance ratios and both homothety factors, and it compares every constructed point with a second transcription of the applet's `FormSquare()`, `DrawGrebe()`, `DrawOK()`, `DrawKO()`, `ComputeLemoine()` and GeoSDoub's bytecode. The check found no false claim on the page: the homothety, the common point and the proportional distances all hold. The applet's own colour choices and serif labels are modernised; the geometry is not.

:::tip
Tick “Show names” and switch between the three views. Watch `K` stay put while the circles of points move, then drag `C` across `AB` to see the factor turn negative.
:::
