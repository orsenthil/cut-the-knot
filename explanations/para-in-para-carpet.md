---
game: Move a point inside a slanted box and watch two blue pieces stay exactly the same size as one red piece; there is nothing to win or lose.
howToPlay: Drag the four corners sideways or slide the green point along the dashed line; focus a point and use the arrow keys (Shift for bigger steps) instead. Tick names or hint to see more, and press Reset to start over.
---

Slide M along the diagonal and the two blue triangles change shape and size, but together they always cover exactly the red triangle. The original cut-the-knot page no longer embeds its Java applet; the archived 2010 copy does, with `CODE="ParaInParaCarpet"` and a 450×400 canvas. This port follows that applet, including its two checkboxes and its quirks.

## What the applet draws

A [parallelogram](wiki:Parallelogram) `ABCD` has `M` on the diagonal `BD`. The line through `M` parallel to `AB` meets `BC` at `N`; the line through `M` parallel to `BC` meets `CD` at `P`. So `MNCP` is another parallelogram. The applet then cuts the diagonal `BD` at `E = AN ∩ BD` and `F = AP ∩ BD`, paints `AFE` red and paints `BEN` and `DFP` blue. The same cuts, in the same order, are what its `Compute()` method draws.

> `blue = area(BEN) + area(DFP) = area(AFE) = red`

The logic test confirms this on more than 85,000 drawn pictures: a lattice of slanted boxes crossed with 101 positions of M, and 1,400 random boxes. It also measures the two blue pieces and the red one separately rather than trusting a single sample.

## Two ratios and the carpets

Draw the other diagonal `AC`. By [similar triangles](wiki:Similar_triangles) `BCD` and `BNM`, the page writes

> `area(ABN) / area(ABC) = BN / BC = BM / BD`
> `area(ADP) / area(ACD) = DP / CD = DM / BD`

Each diagonal halves the parallelogram, so `area(ABC) = area(ACD) = area(ABCD)/2`. Adding the two lines gives `area(ABN) + area(ADP) = area(ABCD)/2`: the two triangles are two carpets that exactly cover half the box. That is the [area](wiki:Area) statement in the page's last formula, and the test checks all three equalities and their sum at every sampled position.

## Why the trapezoids make it work

The page's shorter proof uses a property of a [trapezoid](wiki:Trapezoid): draw both diagonals and the two triangles next to the non-parallel sides have equal area. In trapezoid `ABNM` (with `AB ∥ MN`) those triangles are `BEN` and `AEM`; in trapezoid `ADPM` they are `DFP` and `AMF`. Because `M` lies on `BD`, the two triangles `AEM` and `AMF` together are the red triangle `AFE`. So blue equals red with no lengths measured at all.

## Away from the diagonal, and one faithful quirk

The page says `M` need not lie on `BD`: in `ABD` the red shape `AEMF` is a dart, in `BCD` a kite. That wider claim needs the proof's own crossings, `E = AN ∩ BM` and `F = AP ∩ DM`; with those, the logic test finds equal areas at 200-plus grid positions and confirms the dart/kite split. The applet fixes `E` and `F` on `BD` instead, so outside the diagonal its own triangle `AEF` no longer matches the blue sum; the port keeps that restriction and hides the coloured pieces when `M` leaves the segment `BD`.

There is another quirk in the bytecode: if a corner is dragged past its neighbour, `Compute()` swaps the labels `A↔B` and `C↔D`, leaving `M` on what is now `AC`. The equality then fails, as it does in the applet; the page assumes the ordinary corner order, so the test checks its claims only there.

:::tip
Try ticking the hint and moving M close to B, then close to D: the pink line swings around A while the two blue pieces trade sizes and their total stays fixed.
:::
