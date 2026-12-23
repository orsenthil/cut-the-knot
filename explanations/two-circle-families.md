---
game: This picture shows how three curved shapes appear where circles cross, or where circles cross straight lines.
howToPlay: Pick Ellipse, Parabola or Hyperbola, then slide Unit, Dist or Shift. Drag a red focus dot sideways, or focus it and use the arrow keys.
---

Every blue dot is a crossing of two circles, or of a circle with a straight line. Because a crossing point lies on both curves, its distances to the centres are exactly the radii that were chosen — and choosing the radii in the right pattern forces those distances to obey the defining rule of a [conic section](wiki:Conic_section).

## A crossing point remembers two distances

A [circle](wiki:Circle) is the set of points at one fixed distance from its centre. So if a point `M` is where a circle around `F1` of radius `R1` meets a circle around `F2` of radius `R2`, then `|F1M| = R1` and `|F2M| = R2` exactly. Pair the radii so their sum is constant and every crossing satisfies the [ellipse](wiki:Ellipse) rule `|F1M| + |F2M| = 2a`; pair them so their difference is constant and you get the [hyperbola](wiki:Hyperbola) rule `|F1M| - |F2M| = 2a` (signed), or `||F1M| - |F2M|| = 2a` with absolute values. For the [parabola](wiki:Parabola), a circle around the [focus](wiki:Focus_(geometry)) `F` meets a straight line, and if the line is as far from the [directrix](wiki:Directrix_(conic_section)) as the radius is long, the crossing satisfies `|FM| = dist(M, directrix)`.

## How the circles are paired

Measure radii in whole units: the families have radii `1, 2, 3, ...`. The ellipse mode pairs radii that add to `Dist + Shift` units, and the hyperbola mode pairs radii whose right-minus-left difference is `Shift` units. In standard notation, where the constant is twice the semi-axis `a`:

> `ellipse: R1 + R2 = Dist + Shift, so 2a = Dist + Shift`
> `hyperbola: R2 - R1 = Shift, so 2a = |Shift|`

Those constants are `R1 + R2 = Dist + Shift` for the ellipse and `|R1 - R2| = |Shift|` for the hyperbola, with the signed difference `R2 - R1 = Shift` selecting the branch. At the defaults (Dist 20, Shift 5) the ellipse radii add to 25 units, not 10 — and 10 units of radii could never meet across foci 20 units apart. For a fixed Dist the foci stay put while Shift changes `a`, so each mode traces a confocal family. An ellipse needs `Dist + Shift &gt; Dist`, that is Shift above 0; Shift 0 collapses the dots onto the segment between the foci, and a negative Shift makes the circles miss each other entirely. A hyperbola needs `|Shift| &lt; Dist`; its signed difference means a fixed Shift shows only one branch — flip the sign of Shift to jump to the other branch that the absolute-value equation describes.

## Why the parabola lines work

In parabola mode the left focus `F1` is the focus, and vertical lines are drawn one unit apart. The thick red line is the directrix, placed `2·Shift` units away from `F1` (to the nearest whole line): on the left of the focus when Shift is positive, on the right when it is negative. Each circle of radius `R` is paired with the line exactly `R` units from that directrix, so a crossing point is `R` from the directrix and — being on the circle — also `R` from `F1`. That is the parabola definition with nothing left over. Put the focus at the origin and the directrix at `x = -2h`, where `h = Shift`; squaring `|FM| = |x + 2h|` gives `y&sup2; = 4h(x + h)`, opening right for positive Shift and left for negative. At Shift 0 the directrix passes through the focus and the curve collapses to tangent points on the axis.

## The finite picture

Only finitely many whole-unit radii are used, so each curve is a dotted sample rather than a complete conic. The foci are symmetric about the centre on the midline, and dragging a focus dot changes only Dist. With the largest Dist and Shift there may be no crossing dots at all, even though the ideal conic exists.

:::tip
Try this: in ellipse mode slide Shift down to 0 and watch the dots collapse onto the segment between the foci, then raise it and watch the ellipse fatten. In hyperbola mode flip Shift from `+5` to `-5` to jump between branches, and finish in parabola mode at Shift 0.
:::
