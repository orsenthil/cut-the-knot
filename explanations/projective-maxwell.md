---
game: Two triangles and a straight line make a picture where three lines from each triangle can meet in one spot; there is nothing to win or lose.
howToPlay: Drag a dot, or focus it and use the arrow keys (Shift makes a bigger step). Press Arrange a meeting to see both meetings, or Reset for a fresh picture.
---

Move one dot and the two triangles change shape, yet a remarkable link remains between the lines drawn through the six points on `L`. This is a [projective](wiki:Projective_geometry) version of Maxwell's theorem; the live cut-the-knot page still embeds the Java applet this port follows.

## What the page claims

Let `A0, B0, C0` be the places where `L` cuts the sides `BC, CA, AB`, and `A1, B1, C1` where it cuts `NP, PM, MN`. The page says those same points also lie on [cevians](wiki:Cevian) of the other triangle, and that the two triples of cevians meet together: if `AA1, BB1, CC1` pass through one point, then `MA0, NB0, PC0` pass through one point as well.

That is an *if*, not an *always*: the six crossings exist for any two triangles, but the concurrence has to be arranged. The logic test built 768 pictures that satisfy one concurrence by construction - a lattice of meeting points, second triangles and positions along a side - and found the other concurrence in every one, with largest error below `1e-8` board units. It also checked that all six crossings keep lying on `L` and on their sides across 1,200 random drags.

## Why one meeting forces the other

Read the positions of the six crossings along `L` as [cross-ratios](wiki:Cross-ratio). A cevian through a point of `L` cuts the opposite side, so [Menelaus' theorem](wiki:Menelaus%27_theorem) turns "three cevians meet" into one product of ratios along `L`. The same product, read from the other triangle, is exactly the condition for its three cevians to meet. Because the condition only uses points and lines, any projection of the picture preserves it - that is why this version is projective rather than a statement about lengths or right angles.

## The opening picture and a one-pixel quirk

The applet starts with `MNP` a horizontal copy of `ABC` shifted by 300 units and relabelled. That picture is *not* one of the concurrent ones, so no meeting dots are drawn until you move a crossing; the status line says so. The Java code also calls two lines parallel when the determinant of their coefficients is less than 1, and calls three cevians concurrent only when two computed crossings are less than 1 board unit apart. This port keeps both tests, including the occasional missing dot when the crossings miss by a pixel or two.

## Back to the ordinary theorem

Choose `L` to be the line at infinity. Then `A0, B0, C0` become the [directions](wiki:Parallel_(geometry)) of the sides of `ABC`, and the cevians through them become lines parallel to those sides. Maxwell's original claim says that if the lines through `A, B, C` parallel to the sides of the second triangle meet, then the lines through `M, N, P` parallel to the sides of the first meet too. The test applies a projection sending `L` to infinity to 24 concurrent pictures and checks both parallel triples; all of them meet. The Arrange a meeting button is a study aid added here - the Java applet had only the Show names checkbox.

:::tip
Try Arrange a meeting, then drag one crossing along `L`: the two meeting dots fly far apart, until you drag another crossing back to restore the pattern.
:::
