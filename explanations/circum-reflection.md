---
game: "This is a picture to explore: a point reflected in the three sides of a triangle, and four circles built from the results."
howToPlay: Drag A, B, C or P, or focus a dot and use the arrow keys. Tick the boxes to show the perpendiculars, the circles, the cross points or the names.
---

This fact is recorded in David Wells&rsquo;s *Curious and Interesting Geometry* (1991). Let `P` be any point in the plane of triangle `ABC`. [Reflect](wiki:Reflection_(mathematics)) `P` in the sidelines and call the images `Kₐ` in `BC`, `K_b` in `CA` and `K_c` in `AB`. Then the [circumcircles](wiki:Circumcircle) of the four triangles `ABC`, `AK_cK_b`, `BKₐK_c` and `CK_bKₐ` all pass through one point `Q`. In the picture, `Q` is the second meeting of the circle through `ABC` and the circle through `A, K_b, K_c`, besides `A` itself.

## What a reflection keeps

A point on the mirror line does not move, so it stays the same distance from `P` and from its image. The corner `A` lies on both lines `CA` and `AB`, so

> `AK_b = AK_c = AP`, and likewise `BK_c = BKₐ = BP` and `CKₐ = CK_b = CP`.

The line `AK_b` is the mirror image of the line `AP` in `CA`, and `AK_c` is its mirror image in `AB`, so the angle between them is twice the corner angle:

> `∠K_b A K_c = 2∠BAC` (taken as the smaller angle when twice ∠BAC is more than 180°)

The lines `PPₐ`, `PP_b` and `PP_c` are the perpendiculars to the sides; each foot `Pₐ`, `P_b` or `P_c` is the midpoint of `P` and its reflection. Tick &ldquo;Show perpendiculars&rdquo; to see the three feet.

## Why the four circles share Q

Work with directed angles modulo 180°. On the circle through `A, K_b, K_c, Q`, the [inscribed angle](wiki:Inscribed_angle) that `K_bK_c` subtends at `Q` equals the angle `K_bAK_c` above. On the circumcircle of `ABC`, the directions `QA`, `QB` and `QC` are tied to the sides in the same way. Chasing those directed angles through both circles turns the angle at `Q` on `K_cKₐ` into twice the angle at `B`, which is exactly the condition for `Q` to lie on the circle through `B, K_c, Kₐ`; the same chase at the third corner puts `Q` on the circle through `C, Kₐ, K_b`. The angle-doubling at the corners is what makes the chase close up, whichever corner you start from.

## When a circle is missing

The statement holds whenever the four circles are genuine circles and are not all the same circle. It needs those qualifications. If the angle at `A` is a right angle, then `∠K_bAK_c = 180°`: the points `K_b`, `A` and `K_c` are collinear, and no circle passes through three collinear points, so the `A`-circle is not drawn (and `B` or `C` can do the same). If `P = A`, then `K_b = K_c = A` and that circle is missing too. If `P` is the [orthocenter](wiki:Orthocenter), its three reflections lie on the circumcircle of `ABC`, so all four circles coincide and there is no single second point `Q`. And if `A`, `B` and `C` lie on one line there is no circumcircle at all.

:::tip
Drag `P` far outside the triangle: `Q` still sits on all four circles. Then drag `P` to the point where the three altitudes meet and watch the four circles merge into one.
:::
