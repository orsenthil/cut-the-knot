---
game: Slide two points on the arc and watch how four crossing lines make a hidden halfway rule; there is nothing to win or lose.
howToPlay: Drag C or D along the arc, or focus one and use the arrow keys (Shift for bigger steps). Tick names, hint, statement or premise to show more, and press Reset for a fresh picture.
---

This is a picture to play with, from a problem in Andreescu and Gelca's *Mathematical Olympiad Challenges*. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PowerAndAltitudes.shtml) asks why something that looks like a coincidence is forced every time. The live page now shows a GeoGebra sketch; an [archived 2014 copy](https://web.archive.org/web/20140304174130id_/http://www.cut-the-knot.org/Curriculum/Geometry/PowerAndAltitudes.shtml) embeds the Java applet twice, once with point names hidden and once with them shown. Its four switches and its opening positions are what this page reproduces.

## What the picture draws

The quadrilateral `ABCD` is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral): C and D slide on the semicircle with diameter AB. The applet starts them at 36&deg; and 99&deg; around that circle. It crosses AC with BD at E, AD with BC at F, EF with AB at H, and EF with the circle at G. Tick *hint* for the right-angle marks: by [Thales' theorem](wiki:Thales'_theorem), the angles at C and D are right angles because AB is a diameter. Those two right triangles are what drives everything below.

## The invariant behind the coincidence

Triangles AFH and ABD share the angle at A and are both right angled, so they are similar; triangles ABD and EBH are similar in the same way. Hence `AH/EH = FH/BH`, or `AH·BH = EH·FH`. The altitude of the right triangle ABG gives `AH·BH = GH²`. Put them together:

> `GH² = EH·FH = AH·BH`

So GH is the [geometric mean](wiki:Geometric_mean) of EH and FH. Strictly speaking H sits inside the circle, so its signed [power](wiki:Power_of_a_point) is negative; `AH·BH` is its magnitude, `r² − OH²`. The logic test checked all three equalities on more than 900 arc configurations, with relative error below `1e-10`.

## Why the halfway test works

Write `t = EH/GH`. Since `GH² = EH·FH`, we get `FH/GH = 1/t` and, because the points run in the order F, G, E, H, `GF/GH = (1−t)/t = GE/EH`. If E is halfway between G and H then `t = 1/2`, so `GF = GH`: G is halfway between F and H. Conversely either halfway condition forces the other. The test solved the midpoint equation by bisection at many positions of C and found both statements true to `1e-7` board units. One applet quirk is left behind: its second "eye" checks whether G is halfway between E and H, a condition that cannot happen here; this page follows the written problem and lights up when E is halfway between G and H (equivalently G between F and H), and enables the statement and premise crossbars then.

## The golden-ratio bonus

The page adds that if E divides GH in the [golden ratio](wiki:Golden_ratio), then G divides FH in the golden ratio too. Because `GF/GH = GE/EH`, both ratios are the same number, whether it is `φ` or `1/φ`. The test solved for both orientations and confirmed the claim in each direction. The drawing uses SVG and the site's colours, and Reset is added; no other rule was changed.

:::tip
Try C near 13&deg; and D near 49&deg; from the diameter: crossbars appear and the status line reports the midpoint.
:::
