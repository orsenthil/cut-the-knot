---
game: Three points sit on one straight line and grow five squares; move them and see the blue triangle and the green square always cover the same space.
howToPlay: Drag a blue point, or focus it and press the arrow keys (Shift for bigger steps). Press Show names, hint 1 or hint 2 to reveal more, and Reset to start again.
---

This picture comes from a [sangaku](wiki:Sangaku), a temple tablet: five squares are arranged around three level points, and the puzzle asks how the triangle `KMN` compares with the square `BEKH`. Nathan Bowler's answer, recorded on the cut-the-knot page, is that their areas are exactly equal. The live page has replaced the old Java applet with a GeoGebra model, but its text is unchanged; an archived 2006 copy still embeds `CODE=PythagorasWithVectenInJapan`, and this port follows that applet's construction and switches.

## The claim, in the page's own letters

The three draggable points are sorted by their x positions: `A` on the left, `B` in the middle and `C` on the right. Squares stand on the two gaps, and `BEKH` is the square built on `BE` and `BH`. The page asks for

> `Area(KMN) = Area(DIK) = Area(DUVIK) = Area(AEFGHC) = Area(BEKH)`

and notes that `XAED`, `CYIH`, `DKMR`, `KISN` and `BEKH` are the five squares. The logic test checked this on 2,304 pictures from a full lattice of gap lengths and levels, on 3,000 random level pictures, and on 1,500 more with an independent cross-product calculation: the largest scaled error stayed below `1e-6`. That identity is a [Pythagorean theorem](wiki:Pythagorean_theorem) in disguise: writing `p = AB` and `q = BC`, every one of those five areas is `p² + q²`.

## Why the pieces balance

Put `A = (a, y)`, `B = (a+p, y)` and `C = (a+p+q, y)`. The applet sets `X = (a-q, y)` and `Y = (a+2p+q, y)`, so their midpoint is `(a+p, y) = B`: that is the page's first observation. The side of `BEKH` is the vector `(-p, -q)` turned a quarter turn, so its side squared, and hence its area, is `p² + q²`. A cross product on `KM` and `KN` gives the same value for triangle `KMN`.

The second observation pairs the small triangles: `ABE = DEK = BCH = KHI = pq/2`, together with `BEU` and `BHV`. The four corners `D, U, I, V` form a [parallelogram](wiki:Parallelogram) whose centre `O` is the midpoint of both `UI` and `DI`, so `DOU` and `IOV` match; removing those from `DUVIK` and adding the paired triangles is exactly the cut-and-paste proof the page describes, with [congruent](wiki:Congruence_(geometry)) pieces.

## Two wording traps and two faithful quirks

The live page says `Area(IKH) = Area(BCH) = Area(BHV)`, which the test confirmed on every level picture. The 2006 archive says `IKV` instead; that is a typo, because `IKV = q(p+q)/2`, not `pq/2`. The equalities in the paragraph above also rely on the applet's drag rule: it levels the three points after every move. If their heights differ, `KMN`, `BEKH`, `DIK` and `DUVIK` still agree with each other, but they no longer equal `p²+q²` and the flank triangles no longer match. This port therefore levels the other two handles whenever one moves.

Two small quirks stay. If two handles have exactly the same x position, the applet's assignment leaves its old A/B/C references in place; the port does the same, and the status line asks you to drag sideways. The applet also has no reset button, so the one here restores its three starting positions and keeps whichever switches you chose. The applet lets handles leave the canvas; this port keeps them just inside the frame so they stay easy to grab, and it always prints A, B and C beside the three handles so a keyboard player knows which is which. Its `ShowHint=1` parameter starts both hints on, but the archived page never set it, so both start off here.

:::tip
Try dragging the middle point far to one side, press hint 1 to see the divisions of the square BEKH, then press hint 2 to watch the parallelogram DUIV appear.
:::
