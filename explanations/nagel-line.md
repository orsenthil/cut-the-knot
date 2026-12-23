---
game: "Move a triangle's corners and watch four special dots stay on one straight line."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Turn on the switches to see the circles and construction lines, then press Check the claim.
---

The original page says the applet may suggest an interesting fact: four different ways of finding a centre of a triangle give four points on one line, always spaced in the same way. That is the claim below, and the logic test recomputes it for more than five thousand triangles without finding a counterexample.

## Four dots on one line

The page states: *&ldquo;In any triangle ABC, four points, the incenter (I), the [centroid](wiki:Centroid) (G), the Spieker center (S) and the [Nagel point](wiki:Nagel_point) (M) are collinear. Moreover, IS = SM, IG = 2&middot;GS, MG = 2&middot;IG.&rdquo;* The orange dots in the drawing are those four points and the purple line joins I to M. Here S is the [incenter](wiki:Incenter) of the medial triangle, which is what the page calls the [Spieker center](wiki:Spieker_center). This is more than the sibling *Nagel Point* applet shows: that one only proves that the three lines from the corners to the excircle touch points meet at M (by Ceva), while this one is about the line and the ratios between the centres.

## A half-size copy of the triangle

Let D, E and F be the midpoints of BC, CA and AB. The [medial triangle](wiki:Medial_triangle) DEF is the image of ABC under a [homothety](wiki:Homothety) centred at G with coefficient `&minus;1/2`: for instance `D = G &minus; (A &minus; G)/2`. A similarity sends each centre to the corresponding centre of the image, so the incenter I of ABC lands on the incenter S of DEF. A negative homothety turns a point through G and halves its distance to G, giving `IG = 2 GS` and putting I, G and S on one line. Press &ldquo;Show incircle in DEF&rdquo; to see that small incircle.

## The Nagel point of the smaller triangle

The same homothety sends the Nagel point M of ABC to the Nagel point T of DEF, so M, G and T also line up with `MG = 2 GT`. The page's convenient fact is that the Nagel point of DEF *is* the incenter I of ABC, so `MG = 2 IG`. The logic test checks this identity independently from side lengths and barycentric weights, as well as checking the excircle touch points that make M the Nagel point of ABC. Press &ldquo;Show Nagel point&rdquo; and &ldquo;Show Nagel point in DEF&rdquo; to see the two constructions together.

## Reading off the ratios

Put I at position `0` on the line and M at `1`. The homothety facts give G at `1/3` and S at `1/2`, so S is the midpoint of I and M. Then `IS = SM = 1/2`, `IG = 1/3`, `GS = 1/6` and `MG = 2/3` (all measured along the same line). That is exactly `IS = SM`, `IG = 2 GS` and `MG = 2 IG`. The page compares this with the [Euler line](wiki:Euler_line), where the circumcenter, nine-point center, centroid and orthocenter sit in the same ratios.

:::tip
Try pulling one corner very close to another: the four dots spread far apart, but the three ratios still hold.
:::
