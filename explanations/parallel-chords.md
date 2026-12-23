---
game: Move points around a circle and watch a new line stay parallel to two matching chords; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and press the arrow keys (Shift for bigger steps). Tick Hold chords parallel, Show names or Hint, then press Reset for a fresh picture.
---

Six points sit on one circle. Two chords are parallel, and two more points make four joining lines; somehow their crossings produce a third parallel line. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelChords.shtml) still embeds the Java applet this port follows.

## What the picture claims

Chords `AB` and `CD` are parallel; `P` and `Q` are two more points on the circle. Put `X = BP ∩ CQ` and `Y = AQ ∩ DP`. The page asks us to prove `XY || AB || CD`. The logic test checked that claim on 2,716 lattice pictures and about 4,900 random pictures: the largest angle between `XY` and the chords was below `1e-8` radians. Parallel chords also cut off equal arcs `AC` and `BD`, which the test checked over the same lattice.

## The equal-angle proof

Equal arcs `AC` and `BD` give equal [inscribed angles](wiki:Inscribed_angle): `∠AQC = ∠BPD`. That makes `P`, `X`, `Y`, `Q` a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). In that circle `∠XYP = ∠XQP`, while in the original circle `∠CQP = ∠CDP`; transitivity gives `∠CDP = ∠XYP`, so `XY || CD`. The test confirmed all of these equalities and the concyclicity on thousands of pictures.

One wording correction: as ordinary, unsigned angles, those pairs are sometimes *supplementary* rather than numerically equal — an inscribed angle may stand on the major arc instead of the minor one. They are equal as directed angles modulo 180°, which is what the proof means. The test checks that directed version, and the Hint marks show the pairs.

## Pascal's hexagon and the point at infinity

Take the six circle points in the order `A B P D C Q`. Opposite sides of the hexagon meet at `Z = AB ∩ CD`, `X = BP ∩ CQ` and `Y = AQ ∩ DP`. [Pascal's theorem](wiki:Pascal%27s_theorem) says these three points are collinear. Unlock Hold chords parallel and `Z` moves in from infinity; the test found `Z`, `X` and `Y` on one line in more than 4,500 random pictures, with the largest gap below `1e-8` board units. The parallel case is the same statement with `Z` at infinity: the line through `X` and `Y` points in the chords' direction.

## Switches and edge cases

The applet's Hold chords parallel box starts on, Show names starts off, and Hint starts off. Unchecking Hold disables and unchecks Hint, exactly as the panel does; this page's Reset is an addition, since the applet had none. When two chord ends coincide the applet draws the circle's tangent there, and this port does too. When `C` lands exactly at the midpoint of arc `AB`, the required line is tangent at `C` and the applet's circle intersection fails; this port keeps the last good point instead of crashing. A drag onto the circle's centre is refused for the same reason.

:::tip
Try unlocking the chords, dragging `D` until `Z` comes into view, and then ticking Hint: the same two angle pairs still match.
:::
