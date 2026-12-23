---
game: "This is a picture, not a game: squares are built on the three sides of a triangle, and three lines meet in one special point."
howToPlay: Drag the corners A, B and C, or focus one and use the arrow keys; drag the middle to move the whole triangle. Drag a corner across the opposite side to flip the squares to the inside.
---

Build a [square](wiki:Square) on each side of a [triangle](wiki:Triangle), join each corner to the centre of the square on the opposite side, and the three lines very nearly always pass through a single point. That point is a [Vecten point](wiki:Vecten_points): the first when the squares point outward, the second when they point inward. Ernst Wilhelm Grebe was the first to single out this common point.

## Squares and their centres

Call the sides `a = BC`, `b = CA` and `c = AB`, and the angles at A, B and C simply `A`, `B` and `C`. The centre of the square on BC is called `T_a`, the centre of the square on CA is `T_b`, and the centre of the square on AB is `T_c` — each centre is named for the corner opposite its side. The two diagonals of a square cross at its centre, which is why the diagonals are drawn: follow either diagonal of the square on BC and they cross at `T_a`. The candidate lines are then the three joins `AT_a`, `BT_b` and `CT_c`.

## Why the three lines meet

This is a job for [Ceva's theorem](wiki:Ceva%27s_theorem) in its trigonometric form, which asks for the product `(sin∠BAT_a / sin∠T_aAC) · (sin∠CBT_b / sin∠T_bBA) · (sin∠ACT_c / sin∠T_cCB)` to equal 1. Writing the centre `T_a` by its distances to the three sides (its [trilinear coordinates](wiki:Trilinear_coordinates)): `T_a` sits a distance `a/2` outside BC. Its distance to CA starts from the midpoint of BC, which is half the altitude from B to CA, namely `(c·sinA)/2`, and stepping from that midpoint to the centre moves a further `(a·cosC)/2` away from CA. So the distances to CA and AB are `(c·sinA + a·cosC)/2` and `(b·sinA + a·cosB)/2`. By the sine rule (`a / sinA = b / sinB = c / sinC`) the ratio of these two distances simplifies to `(sinC + cosC) / (sinB + cosB)`, and that ratio is exactly `sin∠BAT_a / sin∠T_aAC`. The other two ratios simplify the same way, and when all three are multiplied, every factor cancels its neighbour: the product is 1. Ceva's theorem then says `AT_a`, `BT_b` and `CT_c` really do meet in a single point.

## The corner squares draw the same lines

Near each corner there is a second, smaller square: near B it is built on the segment joining the two free corners closest to B. Its centre, `N_b`, lies exactly on the line `BT_b` — the same coordinate calculation shows it — and likewise `N_a` on `AT_a` and `N_c` on `CT_c`. That is why the green lines here join opposite centres, `T_a` to `N_a` and so on: each green line is one of the three Vecten lines, drawn between two centres instead of from a corner. All three still cross at the same Vecten point.

## When the two points are not two points

Building the squares inward instead of outward flips every sign above: the ratios become `(sinC − cosC) / (sinB − cosB)` and their cyclic siblings, whose product is still 1, so the inward lines meet in the second Vecten point — usually a different point from the first. For an [equilateral triangle](wiki:Equilateral_triangle), though, all the ratios in both constructions are 1 and both points are the centre of the triangle: there is only one point, not two. And this holds only when A, B and C really make a triangle, and the inward construction needs one more exception: for a [right-angled](wiki:Right_triangle) isosceles triangle with the squares pointing in, the centre of the square on the hypotenuse lands exactly on the right-angled corner and the other two inward centres coincide at the midpoint of the hypotenuse, so the three lines collapse onto one another instead of meeting in a single point. Move any corner a little and the usual picture returns.

:::tip
Drag C across the side AB and watch the squares flip inside: the crossing point moves to the second Vecten point. Then make the triangle equilateral and see the two points merge.
:::
