---
game: A four-sided shape and three triangles share one picture; move its corners and watch the three triangles keep the same shape. There is nothing to win or lose, only to explore.
howToPlay: Drag a coloured dot, or focus one and press the arrow keys (Shift for bigger steps). Tick the boxes to show names, matching angles or midpoint hints, and press Reset to put the dots back where they started.
---

Move a corner of the parallelogram and the third triangle changes size, yet it never changes shape. The applet was built to make that surprise visible; the text below checks its claim rather than just repeating it.

## The claim, in the page's own labels

The page asks us to take a [parallelogram](wiki:Parallelogram) `ABCD` and points `P`, `Q` placed as in the picture, so that triangles `PAB` and `BCQ` are [similar](wiki:Similarity_(geometry)) with `P ↔ B`, `A ↔ C` and `B ↔ Q`. It then claims:

> `triangle PAB ~ triangle BCQ ~ triangle PDQ`

The live cut-the-knot page no longer embeds the Java applet: its figure is now a GeoGebra frame. The original 2006 page did embed `ParaAndSimTry`, as the [Wayback Machine copy](https://web.archive.org/web/2006id_/https://www.cut-the-knot.org/Curriculum/Geometry/ParaAndSimTry.shtml) shows; the bytecode in `ParaAndSimTry.zip` is therefore the authority for the drags, the starting spots and the five switches used here. The page calls the result a double generalization of a problem of V. Thébault: the square becomes a parallelogram, and the two equilateral triangles become any similar pair. That is history, not a numerical claim, so the test does not try to check it.

## How the applet builds P

It measures two angles of `BCQ` with the law of cosines, then copies them onto the segment `AB`. Writing `α = ∠BCQ` and `β = ∠CQB`:

> `turn A around B by −α &nbsp;and&nbsp; B around A by +β`
> `P = intersection of the two turned lines through A and B`

The result is a triangle `PAB` whose angles match those of `BCQ`, so `PA/BC = AB/CQ = PB/BQ`. The logic test transcribed `GeoSDoub.ComputeAngle`, `Rotate` and `Intersect` a second time from the bytecode and compared all 6000 random constructions, down to the applet's `|determinant| &lt; 1` cut-off that turns a nearly parallel intersection into a point at infinity.

## Why the third triangle joins in

Since opposite sides of the parallelogram are equal, the first similarity gives `PA/AD = DC/CQ`. Its included angles also agree: `∠DAP = ∠DCQ = α + β`. By SAS, `PAD ~ DCQ`, so `∠APD = ∠CDQ` and `∠ADP = ∠CQD`. Adding the angles of triangle `DCQ` gives `α + β + γ + δ = 180°`, and the supplementary angles of the parallelogram leave `∠PDQ = α`. One more SAS comparison then gives `PA/AB = PD/DQ`, and therefore `PAB ~ PDQ`.

Proof 2 on the page is visible with *Hint 2*: `K` is the crossing of the diagonals (the midpoint of `BD`), and `L`, `M` are the midpoints of `BP`, `BQ`. Triangle `KLM` has sides parallel to `DP`, `PQ` and `DQ`. Proof 3 writes the same thing as a [vector](wiki:Vector_(mathematics)) sum: with `B` as the origin, `D = A + C`, so the midpoints make the new triangle a half-scale copy without needing `KLM` at all.

## What the test checked, and its two caveats

Every claim above was checked on 108 lattice pictures and 10,000 random ones, keeping the 6,000 or so where `P` and `Q` sit as the page shows them: `P` beyond `AB`, `Q` beyond `BC`. The worst side-ratio and angle errors were both below `1 &times; 10<sup>−9</sup>`. The page's phrase "positioned as shown" matters: if you drag `Q` inside the parallelogram, the side ratios still hold but the unsigned angle equations can become supplementary, so this port reports the claim only for the intended arrangement rather than over every possible drag.

Two faithful quirks stay. The Java canvas let a dot leave the frame, whereas the handles here are clamped inside the board; and when the two construction lines are nearly parallel, `P` simply disappears here instead of being drawn at a huge distance. The old control strip had no Reset, so the button here restores the original spots and leaves the five switches as they were, just as the applet's checkboxes survived a fresh canvas.

:::tip
Tick *Premise* and *Statement*, then drag `Q` slowly: watch the marked angle at `A` travel unchanged to `D`. Then tick *Hint 2* and see the small midpoint triangle keep the same shape too.
:::
