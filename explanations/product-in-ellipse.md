---
game: A point slides around an oval, and the two distances from the green dots to its touching line always multiply to the same number; there is nothing to win or lose.
howToPlay: Drag the blue point around the oval, or focus it and use the arrow keys (Shift for bigger steps). Drag the grey corners to reshape the oval, use the buttons to show or hide the guides, and press Reset to start over.
---

An [ellipse](wiki:Ellipse) has two [foci](wiki:Focus_(optics)). Draw any [tangent](wiki:Tangent) and drop a perpendicular from each focus: the two lengths always multiply to the same number. The cut-the-knot page still embeds this applet (twice: once with the three guides hidden, once with Show=1); its explanation supplies the claims checked below.

## The two distances

Write the ellipse as `x²/a² + y²/b² = 1` with `a ≥ b`, and its foci as `(±c, 0)` where `c² = a² − b²`. The tangent at `(a·cos t, b·sin t)` is `(x·cos t)/a + (y·sin t)/b = 1`. Distances from the two foci to that line multiply to

> `|(c·cos t/a − 1)(c·cos t/a + 1)| / (cos²t/a² + sin²t/b²) = b².`

The logic test checked 1080 ellipse-and-angle pairs and 3000 random pictures: the largest error was below `1e-7`, and the two ways of writing the product on the page agree. When the tangent is parallel to the major axis, each focus is exactly `b` away, so the product is `b × b` — the page's quick way to find the constant. That shortcut assumes the major axis is horizontal; for a tall ellipse the parallel tangent is vertical, which the test also checks.

## The major circle

The feet of the perpendiculars from either focus to any tangent lie on the *major circle*, the circle of radius `a` about the centre. The two tangents in the picture are parallel, so the feet `P₂` and `P′` of the perpendiculars from `F₂` are ends of a diameter through `F₂`. By the [power of a point](wiki:Power_of_a_point) (the [intersecting chords theorem](wiki:Intersecting_chords_theorem)),

> `F₂P₂ × F₂P′ = a² − c² = b².`

This is why the product does not depend on which tangent you draw. The test checked the power of the focus for random chords of that circle as well as for the tangents in the picture.

## The hint chord, and one applet quirk

The page suggests a chord of the diameter circle through `F₂`, perpendicular to `P₂P′`. In the right triangle with diameter `P₂P′` as hypotenuse, the altitude `F₂U` is the [geometric mean](wiki:Geometric_mean) of the two pieces:

> `F₂U² = F₂P₂ × F₂P′ = b², so UV = 2b.`

The test confirmed both equalities on every angle in its sweep. The Java code, however, builds its own chord line by rotating the tangent direction, which puts it *along* the diameter: its `U` lands back on `P₂` or `P′` and the hint strokes collapse. This port keeps that calculation in its logic test but draws the perpendicular chord the written explanation describes. It also keeps the applet's centre guard (a corner drag within 10 px of the middle is refused) and its fixed centre when a corner moves.

:::tip
Try turning the hint on, then drag T close to the top of the oval: the chord stays the same length even though the tangents move a long way.
:::
