---
game: "This is a picture to explore, not a game to win: four points on a circle make a second four-sided shape from the touching lines at those points."
howToPlay: Drag A, B, C or D around the circle, or drag O or R to move or resize it. Focus a point and use the arrow keys, and tick the boxes to show names, long lines or diagonals.
---

Put four points A, B, C, D on a circle. The [tangent](wiki:Tangent) at each point touches the circle only there, and neighbouring tangents meet in a second quadrilateral A&prime;B&prime;C&prime;D&prime; wrapped around the circle. However the four points move, the sideline AB meets sideline CD at a point M that stays exactly on the diagonal B&prime;D&prime; &mdash; and the same happens for the other pair. Here is why.

## Equal tangent lengths

From any point outside a circle, the two tangents to the circle are equal in length. The corner A&prime; is where the tangents at A and B meet, so `A&prime;A = A&prime;B`. Likewise `B&prime;B = B&prime;C`, `C&prime;C = C&prime;D` and `D&prime;D = D&prime;A`. These four equalities are the whole engine of what follows. Everything below is about whole sidelines, not just the segments between corners: M and K are often outside the segments AB and CD.

## Why M lands on B&prime;D&prime;

Let M be where AB and CD meet, and suppose, for a moment, that CD meets B&prime;D&prime; at a different point S. In triangle A&prime;B&prime;D&prime;, the line AB cuts the sides A&prime;B, B&prime;D&prime; and D&prime;A&prime; at B, M and A. By [Menelaus&rsquo; theorem](wiki:Menelaus_theorem), with signed lengths along the lines,

> `(B&prime;M / MD&prime;) &middot; (D&prime;A / AA&prime;) &middot; (A&prime;B / BB&prime;) = &minus;1`

Since `A&prime;A = A&prime;B`, this shrinks to `B&prime;M / MD&prime; = &minus;BB&prime; / D&prime;A`. Do the same in triangle B&prime;C&prime;D&prime; for the line CD meeting B&prime;D&prime; at S, and you get `B&prime;S / SD&prime; = &minus;CB&prime; / D&prime;D`. The tangent equalities `BB&prime; = CB&prime;` and `D&prime;A = D&prime;D` make the two right-hand sides identical, so the ratios are equal. A ratio like `B&prime;M / MD&prime;` picks out exactly one point on the line, so M and S are the same point: AB and CD really do meet on B&prime;D&prime;. Repeating the argument with the other pair of sides puts K, where AD and BC meet, on A&prime;C&prime;.

## One crossing point, four points in a row

Two more meetings come for free. The diagonals AC and BD of the inner quadrilateral and the diagonals A&prime;C&prime; and B&prime;D&prime; of the outer one all pass through a single point P. And the four points where opposite sidelines meet &mdash; M and K from the inner quadrilateral, plus the two points where opposite sides of the outer quadrilateral meet &mdash; all lie on one straight line, the polar line of P for this circle. Drag the points and watch P stay glued to all four diagonals at once.

## The converse needs the matching sides

The meeting fact also has a converse, but it needs care. Given an outer quadrilateral A&prime;B&prime;C&prime;D&prime;, put a point A on side D&prime;A&prime;, B on A&prime;B&prime;, C on B&prime;C&prime; and D on C&prime;D&prime; &mdash; the matching sides, as in the tangent picture. Then AB and CD meet on B&prime;D&prime; *if and only if* AD and BC meet on A&prime;C&prime;. (This is the condition `AA&prime;&middot;BB&prime; / A&prime;B&middot;D&prime;A = CB&prime;&middot;DC&prime; / C&prime;C&middot;D&prime;D`.) The words &ldquo;one vertex on each side&rdquo; alone are not enough: shift every inner vertex one side further round and the first meeting can lie on B&prime;D&prime; while the second misses A&prime;C&prime; completely.

Parallel lines are the one loose end, and they behave well. If AB happens to be parallel to B&prime;D&prime;, the argument above forces CD to be parallel to B&prime;D&prime; as well, so all three lines meet at infinity &mdash; in that shared direction &mdash; and the statement still holds. The picture only truly breaks when two neighbouring points are opposite each other on the circle: their tangents are parallel, the outer corner between them goes off to infinity, and there is no outer quadrilateral to draw until you drag a point away again.

:::tip
Try pulling B all the way round past C: the quadrilaterals cross themselves, the outer corner flies off the board, yet M still sits on B&prime;D&prime; when you bring it back.
:::
