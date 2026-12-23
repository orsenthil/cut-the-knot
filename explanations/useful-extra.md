---
game: Four matching right-angled triangles sit on the sides of a square, and their right-angle corners are the coloured dots.
howToPlay: "Drag any coloured dot round its faint circle, or focus it and use the arrow keys. Tick \"extra\" to see the hidden construction."
---

Four congruent [right triangles](wiki:Right_triangle) sit on the four sides of a square ABCD, and their right-angle corners are M, N, P and Q. However far you drag them, the four corners stay on a single straight line through the centre of the square. This is an illustration, not a game with a winner: there is nothing to reach, only something to see cannot break.

## One triangle, turned four times

Call the two leg lengths of the triangles `a` and `b`. The side of the square is the hypotenuse, so `a² + b²` is the square of the side length, and the whole picture is fixed by the choice of the pair `(a, b)`. Each corner slides on the [circle](wiki:Circle) whose [diameter](wiki:Diameter) is its side of the square: by [Thales' theorem](wiki:Thales%27_theorem) the angle at any point of that circle is a right angle. Dragging M round its circle is therefore the same as choosing a new `(a, b)`, and N, P and Q follow by quarter turns, which is exactly the [congruence](wiki:Congruence_(geometry)) of the four triangles.

Two of the triangles lie inside the square and the other two outside it, except at the two end positions where a corner reaches a square corner. Which pair is inside depends on which half of its circle M is on: with M and P on their outer halves, N and Q are the inside pair; drag M across side AB into the square and M and P move inside while N and Q move out the other side.

## Why the four corners line up

Put the square at `A = (0,0)`, `B = (0,2)`, `C = (2,2)`, `D = (2,0)`, with `y` measured downwards as on the page, and write `M = A + (x, y)`. Since M lies on the circle with diameter AB, centred at `(0,1)` with radius 1, it satisfies `x² + y² = 2y`. The quarter turns give `N = C + (−y, x)`, `P = C − (x, y)` and `Q = A + (y, −x)`.

The centre is `O = (1,1)`. The vector from O to M is `(x−1, y−1)` and the vector from O to N is `(1−y, 1+x)`. Their cross product is `(x−1)(x+1) − (y−1)(1−y) = x² + y² − 2y`, which is zero by the circle equation above. So N lies on the line OM. Finally P is the reflection of M in O and Q is the reflection of N in O, so all four points lie on that one line through the centre. The small green squares in the picture mark the four right angles.

## The extra construction

Ticking "extra" adds point R, chosen so that BCNR is a [parallelogram](wiki:Parallelogram), point S making ADQS a parallelogram, and the feet U and V of the [perpendiculars](wiki:Perpendicular) from Q to BN and from N to QD. Triangles BCR and ADS are then mirror copies of BNC and DAQ.

With those points in place, PRMS and NUQV are both [squares](wiki:Square): for PRMS, for instance, the vectors along two neighbouring sides are `(x+y−2, y−x)` and `(x−y, x+y−2)`, which have equal length and are mutually perpendicular. The two squares have parallel sides and share the centre O, since M and P, N and Q, R and S, and U and V are opposite corners about O. Their diagonals PM and NQ therefore lie on the same line, the very line through M, N, P and Q. These square statements hold while the corners are away from the square's corners: at a corner position the inner figure NUQV flattens onto a diagonal, and at the farthest reach of M from AB the points N, U, Q and V all meet at O, so the inner square shrinks to that single point.

## One number decides everything

Because `a² + b²` is fixed, lengthening one leg shortens the other, and the straight line through the four corners turns about the centre as the proportion changes, from one diagonal of the square at one end position to the other diagonal at the other. Nothing else about the picture can vary: every position is one of these, read off from M alone by the quarter-turn rule.

:::tip
Drag M to its farthest point from AB and watch N and Q meet at the centre. Then drag M almost onto A or B: the triangles flatten onto the sides, but the line through the four corners is still there.
:::
