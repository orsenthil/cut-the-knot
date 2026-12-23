---
game: Slide the dot E and see whether the two blue lines always cross like the corner of a square.
howToPlay: Drag E left or right, or drag the square to move the picture; the arrow keys work too. Tick the boxes to see more.
---

ABCD is a square and E is a point on the line AB. The line DE meets BC at F, the line AF meets CE at G, and then BG turns out to be perpendicular to DE. The problem was passed around on Twitter by David Radcliffe. Nothing in the construction mentions a right angle, yet one appears at H.

## Similar triangles

Extend AG and BG until they meet the line CD at L and M (tick *Show extra*). Because CD is parallel to AB, there are pairs of [similar triangles](wiki:Similarity_(geometry)): CGM with EGB, LGM with AGB, DCF with EBF, and CLF with BAF. They give

> `CM/BE = LM/AB &nbsp;and&nbsp; CL/AB = CF/BF = AB/BE`

With E beyond B, `CL = CM + LM`, and the two lines combine into `AB&sup2; = CM &middot; (AB + BE) = CM &middot; AE`. In terms of [slopes](wiki:Slope), DE has slope `&minus;AD/AE` and BG has slope `BC/CM`, so their product is `&minus;1`: the lines are perpendicular.

The page proves only this case and says the same idea works in the other two. It does, but not word for word. With E between A and B the sum becomes `LM = CL + CM`, and with E beyond A it becomes `CM = CL + LM` (and the signs of the two slopes swap). In both, the end result is still `AB&sup2; = CM &middot; AE`. The logic test checks this in all three cases.

## One calculation for every case

Measure in sides of the square, with A at `(0, 0)`, B at `(1, 0)`, D at `(0, 1)` and E at `(e, 0)`. Intersecting the lines gives

> `G = (e&sup2;, e(e &minus; 1)) / (e&sup2; &minus; e + 1)`

so `G &minus; B` is a multiple of `(1, e)`, while `E &minus; D = (e, &minus;1)`. Their [dot product](wiki:Dot_product) is `e &minus; e = 0`, whatever side of A or B the point E is on.

The problem allows E anywhere on the side AB or its extension, but two places must be left out. With E on A, the line DE is parallel to BC and there is no F. With E on B, both F and G fall on B, so there is no line BG.

## Where H and G travel

H sees the diagonal BD at a right angle, so by [Thales' theorem](wiki:Thales%27s_theorem) it always lies on the circle through the four corners of the square.

G has its own track: it always satisfies `x&sup2; &minus; xy + y&sup2; = x`, an [ellipse](wiki:Ellipse) through A, B and C (but not D) centred where the medians of triangle ABC meet. As E runs off to either side, G closes in on C.

## About this version

The rules and drawing follow the original applet, including a dashed segment EL in *Show extra* that the proof never uses. Names start switched on here, and E and the square stop at the edges of the picture. When E sits on A or B the applet kept showing the last points it had worked out; here they are removed and the line below the picture says why.

:::tip
Move E far to the right, then to the left of A. Tick *Show statement* and watch the corner mark at H travel round the square's circle. If a point leaves the picture, drag the square to make room.
:::
