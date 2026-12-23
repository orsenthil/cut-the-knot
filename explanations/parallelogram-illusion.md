---
game: Two slanted boxes share a side, and one red line looks longer than the other, though no one wins this trick.
howToPlay: Drag dot B or C, or focus a dot and press the arrow keys (Shift for bigger steps). Move the sliders, tick Show hint or Show line, and press Reset to start over.
---

The question on the original page is simply "Which red line is longer?" The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramIllusion.shtml) still embeds the Java applet, with three scrollbars and two checkboxes. This port keeps its picture and its ranges; the two draggable dots and the Reset button are added shortcuts for the same three numbers.

## The answer: the two red lines match

The page says: "The red lines do not appear to be of equal lengths, but they are." That is true. The logic test rebuilt the applet's `ComputePoints`, `GetParallelTo` and `Intersect` a second time from its bytecode and compared them at 250,036 settings covering the whole scrollbar space. At every one, `BE = CE` to within `1e-7` board units. The lines are drawn in red: `BE` from the lower left corner up to E, and `CE` from the lower right corner up to the same E. The page's "begger" is a typo for bigger; the claim that our eyes read the two lengths differently is about [optical illusion](wiki:Optical_illusion), not something a length measurement can prove or disprove.

## Why E sits above the midpoint

Points B and C are at the same height, and the applet puts `E.x = (B.x + C.x) / 2` while `E.y = A.y`. If `h` is the drop from the top line to BC and `s` is the length of BC, then

> `BE² = (s/2)² + h² = CE²`

So E is on the [perpendicular bisector](wiki:Perpendicular_bisector) of BC. Ticking *Show hint* draws the pink drop from E straight down to the midpoint of BC, which makes the equality visible. The test checked both facts — perpendicular and midpoint — at all 250,036 settings.

## Two parallelograms and the extra line

The figure always contains two [parallelograms](wiki:Parallelogram): `ABCD` and `ABFE`, sharing the side AB. The page says they are there "even when the midline is not present": unticking *Show line* hides EF, yet both four-sided figures keep their parallel sides. With the opening sliders, F lies on BC and ABFE is the smaller box; slide Shift past Width and F moves beyond C, ABFE becomes the larger box, and the applet switches to drawing only part of the outline. It then draws EF twice — a harmless quirk of the original bytecode, kept here. Another quirk: with Shift and Width both at their maximum, C lands 12.5 board units past the right edge; the SVG clips it rather than growing the page. The brain's habit of grouping the lines is the same one behind the [Kanizsa triangle](wiki:Kanizsa_triangle) the page mentions.

:::tip
Try Shift at its maximum with Width near its minimum: F jumps past C, the red lines still match, and ticking Show hint puts the pink line right over the midpoint of BC.
:::
