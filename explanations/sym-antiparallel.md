---
game: "This is a picture to explore: a short line cuts across a triangle's corner, and the thick line from that corner always passes through its middle."
howToPlay: Drag the corners A, B, C or the green point T, or pick a point and use the arrow keys. Watch the two halves stay equal.
---

Take a triangle ABC and look at the corner C. The line from C to the middle M of AB is the median. Mirror it in the [bisector](wiki:Bisection#Angle_bisector) of angle C and you get the [symmedian](wiki:Symmedian) CS. The picture shows that it cuts a whole family of lines exactly in half.

## Antiparallels

A line UV with U on CA and V on CB is *antiparallel* to AB when it makes the same angles with the sides as AB does, but crosswise: angle CVU equals angle A and angle CUV equals angle B. Then triangle CUV is [similar](wiki:Similarity_(geometry)) to triangle CBA, only turned over. The tangent to the circle ABC at C is one such line (the tangent-chord angle theorem), so every line parallel to that tangent is antiparallel to AB. This is how the applet draws UV through T.

## Why T is the middle

Let the similarity of CBA onto CUV carry the median CM to a line CT with T on UV. A similarity keeps midpoints, so T is the midpoint of UV, and it keeps angles, but it turns the triangle over, so angle ACM becomes angle VCT. That says CT is the mirror image of CM in the bisector of C. This is the definition of the symmedian, so T lies on CS. Read backwards: the midpoint of every antiparallel to AB lies on the symmedian from C. The test confirmed it on thousands of random triangles and positions of T. A point T not on CS is not the middle of its antiparallel.

The applet's formula puts the foot S on AB with `AS : SB = CA&sup2; : CB&sup2;`; the test also checked that CS and CM make equal angles with CA and CB. The two shaded wedges show that equality. If CA = CB, symmedian and median are the same line.

## The right triangle

The page adds a corollary: if the angle at B is right, the symmedian point (where the three symmedians meet) is the midpoint of the altitude BH to the hypotenuse. The altitude BH is antiparallel to BC for the angle at A, and to AB for the angle at C, so the symmedians from A and from C both pass through its midpoint, and the two lines meet there. The test confirmed this, and that the symmedian point has the weights `a&sup2; : b&sup2; : c&sup2;`, on 500 right triangles. One correction to the page's wording: BH is not antiparallel to AB and BC at the same corner; it is antiparallel to BC seen from A, and to AB seen from C. (Its "summedian" is a typing slip for symmedian.)

:::tip
Drag C until it sits straight above the middle of AB, so that CA = CB. The symmedian and the median fall on top of each other, and UV is parallel to AB.
:::
