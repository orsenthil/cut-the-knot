---
game: Four dots sit on a circle and their tangents make a second four-sided shape; there is nothing to win or lose.
howToPlay: Drag a dot, the centre O or the radius handle R, or focus one and use the arrow keys (Shift for bigger steps). Tick the boxes to show names, sides, extra labels or the axis, and press Reset to start again.
---

Put four points on a circle and draw a [tangent](wiki:Tangent) at each one. The tangents cross in four more points, and the two four-sided shapes turn out to know everything about each other: each side of one is the polar of a corner of the other. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PolesPolars.shtml) still embeds the original Java applet twice, once with names hidden and once with names shown; this port follows that applet and the text on the same page. No archived copy was needed.

## Tangents build a second quadrilateral

The tangents at A and B meet at A′, those at B and C at B′, those at C and D at C′, and those at D and A at D′. So the line A′B′ is just the tangent at B, B′C′ the tangent at C, C′D′ the tangent at D and D′A′ the tangent at A: the outer shape has the circle touching all four of its side lines. The page calls such a polygon *inscriptible*; its parenthetical description says "equilateral", which is a slip for "quadrilateral". The logic test checked all four tangencies on 320 generated quadrilaterals, with the signed distance from the centre to each side equal to the radius.

## Each corner swaps with a side line

In a circle of centre O and radius R, the [polar](wiki:Polarity_(mathematics)) of a point P is the line `(P−O)·(X−O) = R²`. For a point on the circle that is simply the tangent there, so A's polar is D′A′, B's is A′B′, C's is B′C′ and D's is C′D′. For a point outside, the polar joins the two tangency points, giving A′↔AB, B′↔BC, C′↔CD and D′↔DA. All eight pairs were checked on the same 320 pictures, as was [La Hire's theorem](wiki:La_Hire%27s_theorem) in the form M↔KP, K↔MP and P↔KM, where P = AC∩BD, M = AB∩CD and K = AD∩BC.

## One meeting point and one straight line

Because A′C′ is the polar of M and B′D′ the polar of K, those two diagonals of the outer shape meet at P, the meeting point of AC and BD: the test found the same point every time. L and N are the poles of AC and BD; the polar of P is KM, so K, L, M and N all lie on that one line, and the dashed axis in the picture is exactly it (the Java applet drew it in magenta). Read the four tangent lines as a [complete quadrilateral](wiki:Complete_quadrilateral): LN, A′C′ and B′D′ are its three diagonals, meeting the other lines at K and M.

The page's last claim is that L and N are harmonically separated by K and M, and that K, P and M, P do the same on the two primed diagonals. In signed lengths, `KL/KN : ML/MN = −1`, `KC′/KA′ : PC′/PA′ = −1` and `MB′/MD′ : PB′/PD′ = −1`. Each is a [cross ratio](wiki:Cross-ratio) of −1. All three held on all 320 quadrilaterals; when AB and CD are parallel the point M is at infinity, which the construction skips rather than pretending is a finite dot.

## What the old applet did

A, B, C and D start at angles 0, π/2, 4π/3 and 5π/3 on a circle of radius `min(width, height)/5`, and dragging a dot projects it straight back onto the circle. The four Java checkboxes all took their starting value from the ShowNames parameter; the teaching copy has all four ticked, which is the default here. Names L and N appear only with "Extended", and K and M only with "Inscribed" or "Axis"; those small quirks are kept. The applet also draws a circle through the four [orthocentres](wiki:Orthocenter) of triangles KMA, KMB, KMC and KMD, though the page never mentions it. At the start two of those orthocentres coincide, so the applet's "determinant below one pixel" test makes that circle vanish; after a drag it usually returns. Reset is a modern convenience the applet did not have. Nothing here can be won, so the first change simply marks the picture as explored.

:::tip
Try dragging A close to B: A′ runs far away, the red diagonals swing round, yet P stays the meeting point of the blue ones. Then untick every box and watch the names and axis disappear while the two quadrilaterals remain.
:::
