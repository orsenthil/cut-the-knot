---
game: Move the points and turn the dials to see how one triangle makes two more, and where their matching lines meet.
howToPlay: Drag a dot, or focus it and use the arrow keys. Move the turn and scale sliders, tick the boxes to show lines, triangles and circles, or press Reset.
---

Start with one triangle. Two [spiral similarities](wiki:Spiral_similarity) turn it into a second and a third: each turn has a centre, an angle and a scale. Matching sides of the three triangles cross in pairs. The crossing points and the three centres hide a surprising amount of order.

## One rule makes all three figures

With centre `K`, turn `&theta;` and scale `k`, the rule is `P' = K + k&middot;R<sub>&theta;</sub>(P &minus; K)`. Turn and scale once about the first centre to get B, then again about the second to get C. Because a turn plus a stretch is a [direct similarity](wiki:Similarity_(geometry)), every angle and every length ratio inside the triangle is kept. In the old applet a dial's scale was the control point's distance from its centre divided by the dial's radius; its starting angle was `30&deg;` and its starting scale was `1`. Here the two sliders set those numbers directly, and dragging the small green dial point does the same thing.

## Where matching lines cross

Write `D<sub>i</sub>` for the crossing of side `A<sub>i</sub>A<sub>i+1</sub>` with the matching side of the second triangle, and `D'<sub>i</sub>` for the same crossing with the third. The centre of the spiral similarity taking one triangle to the other is found like this: let `X` be the crossing of the two corresponding sides, draw the two [circles](wiki:Circumcircle) through `(A, A', X)` and `(B, B', X)`, and take their crossing other than `X`. The code does this for two different pairs of sides; the two answers agree, and then three more such centres locate the single spiral similarity that takes `D<sub>1</sub>D<sub>2</sub>D<sub>3</sub>` onto `D'<sub>1</sub>D'<sub>2</sub>D'<sub>3</sub>`.

## The circle that holds the special points

The three centres of similitude lie on one circle, the circle of similitude. The two triangles are [perspective](wiki:Perspective_(geometry)) with that centre triangle: the lines joining corresponding vertices meet at one point for each triangle. Those two points `V` and `W`, and the spiral centre `M` from the previous paragraph, all lie on the same circle of similitude. This test checked that claim on more than 250 well-conditioned configurations covering the dial ranges, as well as that each line really passes through its named point. The cut-the-knot proof page ends with "to be continued", so these checks are the verification offered here, not a quotation from a finished proof.

## What the old applet did

Three small habits of the Java code are kept. Its circle helper takes the *average* of the three measured radii; for a true circumcircle that is the same radius. Its second computation of the centre of similitude is overwritten by the first, which is harmless because both compute the same point. Its `Other()` helper treats points less than `1` unit apart as the same: if a true spiral centre lands that close to the side crossing, the applet picks the crossing instead and `M` moves off the circle. The test reproduces this quirk and also checks that the theorem holds away from it. The applet placed the centres and triangle at random and started with all display boxes empty; this page fixes a pleasant starting picture and shows the theorem's lines and circles at once. All six display boxes and both dial controls behave as before; point names start off, as in the first applet on the page.

:::tip
Try making the two turns equal and opposite. The second triangle comes back parallel to the first, and the circle of similitude grows far away; then nudge one dial by a degree and watch it rush back.
:::
