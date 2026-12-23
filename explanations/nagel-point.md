---
game: "Move a triangle's corners and watch three lines keep meeting at the same spot."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Press Show hint for matching tick marks, and Check the claim to test your triangle.
---

The original page asks: *&ldquo;Let E, D, F be the points of tangency of the excircles of ABC and its sides, as in the applet below. Prove that AD, BE, CF are concurrent. The point of concurrency is known as the Nagel point of ABC.&rdquo;* Drag the corners: the three dark lines always cross at the same yellow dot M. This is a different claim from the [Nagel line](wiki:Nagel_line) page, which puts the incenter, centroid, Spieker center and Nagel point on one line in fixed ratios; here the subject is only the concurrence of AD, BE and CF.

## Where the three touch points are

Each [excircle](wiki:Incircle_and_excircles) lies opposite one vertex. The one opposite A touches side BC at D, the one opposite B touches CA at E, and the one opposite C touches AB at F. If `a = BC`, `b = CA`, `c = AB` and `s = (a+b+c)/2`, then `AF = s-b`, `BF = s-a`, `AE = s-c`, `CE = s-a`, `CD = s-b` and `BD = s-c`. The logic test compares all nine contact points here with these side-length formulas on every triangle in its sample.

## Equal tangents split the perimeter

Two [tangents](wiki:Tangent_lines) drawn from one point to the same circle have equal lengths. For the excircle opposite C, that gives `AT = AF`, `BU = BF` and `CT = CU`. Press Show hint to see the matching marks on AF/AT and BF/BU and the two blue lines from C. Therefore `b + AF = a + BF = s`: F splits the perimeter in two equal halves. The other two touch points split it the same way.

## Ceva makes the lines meet

Substitute the six lengths into [Ceva's theorem](wiki:Ceva%27s_theorem): `(AE/CE)(CD/BD)(BF/AF) = ((s-c)/(s-a))((s-b)/(s-c))((s-a)/(s-b)) = 1`. So AD, BE and CF must pass through one point. The logic test checks this product, and the concurrence itself, over thousands of triangles, including thin and obtuse ones.

## The point they meet at

In [barycentric coordinates](wiki:Barycentric_coordinates) the meeting point is `(s-a : s-b : s-c)`; it is the [Nagel point](wiki:Nagel_point) of ABC. The page remarks that D, E and F also appear in a quite different construction on the [medial triangle](wiki:Medial_triangle). Every claim above held throughout the tested sample; there is no win or loss here — press Check the claim when you have finished exploring.

:::tip
Press Show hint, then pull C far to one side. The tick marks still match, and the three lines still meet.
:::
