---
game: "This is a picture, not a game: it cuts each corner of a triangle into equal pieces and joins the lines to build 27 new triangles."
howToPlay: Drag the corners of the big triangle, pick two of the 27 and change the fraction with the plus and minus buttons. When the three lines joining matching corners meet at one spot, the two triangles line up.
---

Cut every corner of a triangle into three equal pieces and the nearest cut lines from neighbouring corners meet in three points. Frank Morley noticed in 1899 that those three points always form an equilateral triangle, however lopsided the triangle is. This applet draws that pair of triangles and 25 more built from bisectors, perpendiculars and centres, then lets you join any two of the 27 and see whether the joining lines meet.

## Morley's theorem

Let ABC have angles A, B, C. The line from B at angle A/3 to BA and the line from C at A/3 to CA meet at a point P; doing the same round the triangle gives Q and R, and [Morley's theorem](wiki:Morley%27s_trisector_theorem) says PQR is equilateral. The second triangle P'Q'R' uses the outside of each angle, (180° &minus; A)/3, and is equilateral too. The logic test measured all three sides on 120 random triangles: they differ by less than one part in a hundred million of their length. UVW and U'V'W' come from non-adjacent cuts instead; the test found those are not equilateral in general, so this page does not claim they are.

## The fraction of an angle

The two numbers at the bottom set the fraction `den / num` of each vertex angle used by the lines, between `1/100` and `100/3` in the applet's own ranges (numerator 3 to 100, denominator 1 to 100). At `1/3` they are the trisectors. At `1/2` they are the ordinary bisectors: the test checked that PQR then collapses to the [incentre](wiki:Incenter) of ABC and P'Q'R' to its three excentres. A line and its mirror image in the bisector are called [isogonal](wiki:Isogonal_conjugate), which is why any fraction gives a matched pair of lines at each corner.

## Perspective triangles

Two triangles are [perspective](wiki:Perspective_(geometry)) when the three lines joining matching corners pass through one point. For points on the sides of a triangle, [Ceva's theorem](wiki:Ceva%27s_theorem) turns this into a product of ratios equal to 1; the cut-the-knot article proves ABC and LLL (AQC-AC) perspective that way, and proves ABC and HHH (AQR) are *not* perspective by showing the product is not always 1. The area readout is Heron's formula for the little triangle cut out by the three lines (the test checked it against a shoelace calculation), so it is zero exactly when they meet. Measured over a grid of triangles, exact concurrences have a gap below one part in a billion, while the closest of the page's "near hits", III (ABR) against III (AQR), still misses by about `1e-7`; the page warns that some pairs only look concurrent.

## The 27 triangles

Five are the basic ones: ABC, the two Morley triangles PQR and P'Q'R', and UVW, U'V'W' from the other cuts. The other 22 come from three kinds of construction, each pairing one triangle with another: LLL crosses angle bisectors of the first with sides of the second, AAA drops perpendiculars, and III, OOO and HHH take the incentres, circumcentres or orthocentres of the triangles formed by a vertex of one and a side of the other. Which one is which was read from the applet's raw bytecode, since the compact disassembly leaves the calls inside the 27-way switch out, and the logic test compares a second, independent transcription of that switch with the port for all 27 choices on a grid of triangles.

:::tip
Set Triangle 1 to PQR and Triangle 2 to AAA (ABC-PQR): the three joining lines meet. Then try HHH (AQR) with ABC: drag a corner and watch the little triangle refuse to shrink to a point.
:::
