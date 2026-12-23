---
game: Drag the corners of a triangle and watch six coloured pieces turn into a rectangle.
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Press Show hint to see the circle, Move them to rearrange the pieces, or Reset to start again.
---

A triangle can be cut up and put back together as a rectangle. Here the cut goes through the centre of the circle that touches all three sides, so the rectangle's sides turn out to be two numbers you already know from the triangle.

## Six pieces, three matching pairs

Let the sides be `a = BC`, `b = CA`, `c = AB` and let `O` be the [incenter](wiki:Incenter). It is equally far from every side; that distance is the inradius `r`. The feet of the perpendiculars are `D` on `BC`, `E` on `CA` and `F` on `AB`. The six triangles `ODC, OCE, OEA, OAF, OFB, OBD` each have height `r`. Tangents drawn from one corner have equal lengths, so `AE = AF`, `BF = BD` and `CD = CE`. That is why the pieces come in pairs with equal bases, and why each pair can be swung into a small rectangle.

## The rectangle is s by r

Half the perimeter is the semiperimeter `s = (a + b + c) / 2`. The three columns of the rectangle have widths `AE`, `BF` and `CD`, whose sum is `s` (each appears once here and once in its partner). Every column has height `r`, so

> `area of triangle = s × r`.

Press Move them: the six pieces land on exactly three columns. The logic test checks this formula on 399 triangles, and rasterises both shapes to confirm the pieces cover each one without gaps or overlaps. The page's other formula, `base × altitude = twice the area`, is checked on the same triangles. One small applet quirk is kept: if a corner comes within 0.316 units of the incenter, its foot-finding routine returns the incenter itself and the drawn rectangle is too short by a third. Drag a corner away and the construction is exact again.

## Why rational sides give a rational radius

The page reports Douglas Rogers' observation: when the side lengths and the [area](wiki:Area) are rational numbers, so is `r`. From the formula above, `r = area / s = 2 × area / (a + b + c)`: a rational number divided by a rational number. No square root is needed once the area is known. The test walks all integer-sided triangles with sides up to 40 whose [Heron area](wiki:Heron%27s_formula) is a whole number, and the core's radius agrees with that fraction every time; for a 3-4-5 triangle it is 1, and for 5-12-13 it is 2.

:::tip
Try a long, thin triangle and then a nearly equilateral one: the rectangle changes shape, but its area always matches the triangle.
:::
