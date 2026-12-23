---
game: "This is a picture, not a game: two pointy bumps sit on a straight line, and lots of special points end up on one circle."
howToPlay: Drag B along the bottom line, or focus B and use the left and right arrow keys. Tick the boxes to show names, equal marks, or the three hints.
---

Put B anywhere on AC and build the two bumps. Ten points are then named: B itself; M, where AY crosses CX; the [midpoints](wiki:Midpoint) Q of AC, L of CX, K of AY, N of BX and P of BY; U, the centre of triangle ACD where D is where AX crosses CY; and V and W, defined in the third section below. However B moves, all ten stay on the one red circle — and the centre of that circle is simply the midpoint of BU.

## A turn of 60° moves one bump onto the other

The bumps XAB and YBC are [equilateral triangles](wiki:Equilateral_triangle) on the same side of AC, so `AX = AB = BX` and `BY = BC = CY`. Triangles ABY and XBC match by SAS: `AB = BX`, `BY = BC`, and the included angles are both `∠ABY = ∠XBC = 120°`. So a [rotation](wiki:Rotation_(mathematics)) about B through 60° carries one triangle onto the other, AY onto CX in particular. The two crossing lines therefore meet at `∠AMX = 60°`, and `AY = XC`. Hint 2 draws the two circumcircles, through A, B, X and through B, C, Y: they meet again at M, besides B.

## Midpoints do the heavy lifting

Joining two midpoints of a triangle gives a segment parallel to the third side and half its length. Applied all over the figure this gives `LQ ∥ AX` and `KQ ∥ CY`, so `∠KQL = 60°`; it also gives `NL ∥ BC` and `KP ∥ AB`, so NL and KP are both parallel to AC, and `KN = LP`, so KNLP is a trapezoid with equal legs. Because BX and CY are parallel, the midlines LT and PT are parallel too, so L, P and T lie on one straight line; likewise K, N and S are collinear — these are the two long dashed segments in hint 1. Angles standing on the same chord are then equal or supplementary, which is exactly what puts points on a common [circumcircle](wiki:Circumcircle): K, L, M and Q join it first, then N and P, and B joins because `∠NBP = 60°` (the angle between BX and BY). Altogether B, K, L, M, N, P and Q lie on the same circle.

## Three more points: U, V and W

AX is the fixed 60° ray from A and CY is the fixed 60° ray from C — neither depends on where B is. Their meeting D is therefore the apex of an equilateral triangle built on AC, and its centre U (the same point whether you mean [centroid](wiki:Centroid) or circumcentre, since the triangle is equilateral) never moves. The lines AU and CU pass through N and P respectively, and `∠BNU = ∠BPU = 90°`, so N and P lie on the circle with diameter BU — which is the red circle. For V, the intersection of S′Q with SP (S′ the midpoint of AX, S the midpoint of AB): S′Q is parallel to XC and SP is parallel to AY, so `∠PVQ = 60°`, the same angle that B makes with PQ, and V lies on the circle. For W, the intersection of T′Q with TN (T′ the midpoint of CY, T the midpoint of BC): T′Q is parallel to AY and TN is parallel to XC, so `∠QWN = 60°` while `∠QBN = 120°`; those two add to 180°, as opposite angles of a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) must, and W lies on the circle too. In hint 3, the perpendicular to AC at A meets the circle through A, B, X again at X′, the one at C meets the circle through B, C, Y again at Y′, and X′, M and Y′ are collinear with U exactly the midpoint of X′Y′.

## Where the middle and the golden spots need care

Two angle values swap places as B crosses the middle. The angles `∠LPK` and `∠NKP` are 120° while B is on the A side of Q and 60° on the C side, so the argument above uses “equal or supplementary” rather than one fixed value. And `∠KML` is 120° for B between the two positions where M coincides with K or with L, and 60° outside that stretch. Exactly at B = Q several named points merge: B = Q, K = N, L = P and M = U, so the ten names are six distinct points, still all on the circle — but angles at merged points are not defined there. The same merging happens at the two positions where M meets K or L. Away from those spots the ten points are genuinely ten different points on the circle.

:::tip
Drag B slowly across the middle and watch the points merge and separate again. Then slide B right to one end, tick Hint 3, and follow the line X′Y′ through M to its midpoint U.
:::
