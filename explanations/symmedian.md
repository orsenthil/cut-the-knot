---
game: A triangle, a circle round it and a few lines hide a mirror trick; there is nothing to win or lose.
howToPlay: Drag the three corners to change the triangle. Tick the boxes to show the names or the helper lines.
---

Draw the circle through the three corners of a triangle, then the two lines that just touch it at `A` and at `B`. They meet at a point `S`. The line from `C` to `S` turns out to be a famous line: the symmedian.

## What a symmedian is

From `C` draw the median `CM` to the middle of `AB` and the angle bisector `CL`. The [symmedian](wiki:Symmedian) is the mirror image of the median in the bisector, so `∠ACS = ∠MCB`. The test confirmed this on thousands of random triangles, acute and obtuse. The symmedian also cuts `AB` in the ratio `CA² : CB²`, and all three symmedians meet at the symmedian (Lemoine) point; the test checked the first and that this point lies on `CS`.

## The proof on the page

An [antiparallel](wiki:Antiparallel_(mathematics)) to `AB` is a line that cuts `CA` and `CB` so that the little triangle is similar to `CBA` but turned over. The known fact is that the midpoints of all antiparallels to `AB` lie on the symmedian from `C`; the test checked it for five antiparallels in each triangle. Now draw the antiparallel through `S` (the tangent at `C` is one, so draw the parallel to it; the "hint" box shows it) and let it meet `CA` at `U` and `CB` at `V`. The angles at `A` make triangle `USA` isosceles, so `SU = SA`; likewise `SV = SB`. Two tangents from one point are equal, `SA = SB`. So `SU = SV`: `S` is the midpoint of `UV`, hence on the locus, hence `CS` is the symmedian. All of `SU = SA`, `SV = SB`, `SA = SB` and "S is the midpoint of UV" held in the test, including when `C` is obtuse.

## The circle's own view

`L` is the point of the circle nearest `S` and `T` the opposite end of that diameter; `L` is the middle of the arc `AB`, which is why `CL` bisects the angle at `C`. The tangent length has a formula, `SA = c / (2 |cos C|)`, and the test confirmed it. When `C` is a right angle, `AB` is a diameter, the two tangents are parallel and `S` does not exist: the symmedian is then the altitude, and the page says nothing about that case. The figure goes blank for `S` there.

:::tip
Make the triangle isosceles with `CA = CB`: the median, bisector and symmedian fall on one line. Then drag `C` towards a right angle and watch `S` fly off to infinity.
:::
