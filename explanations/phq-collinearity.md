---
game: Move a triangle and watch three marked points stay on one straight line; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and use the arrow keys (Shift for bigger steps). Tick the boxes to show labels and helper lines, then press New configuration for a fresh triangle.
---

Draw two circles inside a triangle, one on each of two sloping sides, and mark where they cross. To the eye the two crossings have nothing to do with the triangle's high point. Yet a straight line through the crossings always passes through that point too. The page credits the problem to Andreescu and Gelca, and earlier to Sharygin; the live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PHQCollinearity.shtml) still embeds Bogomolny's Java applet, together with the full proof.

## The claim, and how far it was checked

Let `M` lie on `AB` and `N` on `AC`. The circles with diameters `BN` and `CM` meet at `P` and `Q`. The page asks us to prove that `P`, `Q` and the [orthocenter](wiki:Orthocenter) `H` are [collinear](wiki:Collinearity). The logic test swept 3,888 lattice pictures (six apex positions, eight heights and all 81 pairs of rider positions) and 12,000 random pictures. Wherever the two circles really cross, the largest distance of `H` from the line `PQ`, measured against the board's size, stayed below `1e-8`. It also confirmed the page's chord identity `BH &times; HH_b = CH &times; HH_c` with the same accuracy.

The page says the triangle need not be *acute* after all. That is true whenever the crossings exist: all 1,134 obtuse pictures in the lattice had two real crossings, and so did more than 500 of the random obtuse pictures; every one was collinear. Many other random obtuse pictures have no real crossings at all, so the statement has nothing to assert there; the page's wording leaves this case unspoken. Circles that nearly coincide also make the applet's own intersection routine return the same point twice. This port hides such crossings instead of drawing a false line.

## Why one line appears

The feet of the altitudes from `B` and `C` lie on the [circle](wiki:Circle) with diameter `BC`, because each sees `BC` at a right angle. The high point sits where the two altitude chords cross, so the [intersecting-chords theorem](wiki:Intersecting_chords_theorem) gives `BH &times; HH_b = CH &times; HH_c`. Now move `N` anywhere along `AC`: the altitude through `B` is perpendicular to `AC`, so the [power](wiki:Power_of_a_point) of `H` in the circle with diameter `BN` is still `BH &times; HH_b`, whatever the position of `N`. The same argument for the circle on `CM` gives the same power. Points with equal powers lie on one [radical axis](wiki:Radical_axis); both `P` and `Q` lie on it because they belong to both circles, and `H` lies on it because its powers agree. Hence the three are collinear. The test also built a third circle on a diameter from `A` to a random point of `BC` and found the same power at `H`: the high point is the radical centre of the three circles.

## What the applet actually draws

The Java code divides integers when it builds the picture: the corners start at `(151, 100)`, `(108, 409)` and `(541, 409)` in a 650-by-600 canvas. It puts `M` 40% of the way from `A` to `B` and `N` halfway from `A` to `C`. Dragging a corner keeps those fractions; dragging `M` or `N` changes its fraction and projects the point back onto its side. The high point is averaged from three altitude intersections, and the lower crossing is named `P`. The four boxes are the applet's own &ldquo;names&rdquo;, &ldquo;premises&rdquo;, &ldquo;statement&rdquo; and &ldquo;hint&rdquo; checkboxes; the page embeds it twice, once with `Show=0` and once with `Show=1`. The Java applet has no reset button; the one here restores the same opening picture without changing the boxes. The logic test compares a second, literal transcription of its whole construction with this port across 4,000 random positions.

:::tip
Tick &ldquo;hint&rdquo;, then drag `M` past `B`: the helper circle stays on `BC`, and the red line through `P` and `Q` still crosses the high point.
:::
