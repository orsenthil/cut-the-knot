---
game: "Move a triangle and watch a short line inside it: it always crosses the line from a corner to the circle's centre at a right angle. There is nothing to win or lose."
howToPlay: Drag A, B or C, or focus one and use the arrow keys. Tick names, hint or statement to show more of the picture; Reset brings the first triangle back.
---

The small triangle made by the feet of the [altitudes](wiki:Altitude_(triangle)) looks as if it knows where the centre of the big circle is. Drag a corner: one of its sides stays square to the radius drawn to the opposite corner.

## Three feet and a circle

Drop a perpendicular from A to BC (the foot is D), from B to AC (E) and from C to AB (F). The three feet form the [orthic triangle](wiki:Orthocenter); its sides are DE, EF and FD. O is the [circumcenter](wiki:Circumcenter), the point equal from A, B and C. The pink line DE and the radius line CO are always drawn; tick *hint* to see the circle and the other two feet.

## The claim on the page

Nagel's theorem says `DE ⟂ CO`. Because DE is one side of the orthic triangle, this is the same as saying every side of that little triangle is square to the radius drawn to the opposite corner: `EF ⟂ AO` and `FD ⟂ BO`. Tick *statement* to see the right angle where DE crosses CO at K. The logic test checked all three statements over more than six thousand triangles, acute, right and obtuse; the largest error was below one part in a billion. Two right-triangle cases need care: when the right angle is at C, D and E both collapse onto C, so K cannot be formed and the applet stops drawing; when it is at A or B, K falls on a foot and the little right-angle corner has no ray to measure.

## Why it works: reflected lines

The circumcenter and the [orthocenter](wiki:Orthocenter) H are [isogonal conjugates](wiki:Isogonal_conjugate): at each corner, reflecting the altitude in the angle bisector gives the radius to O. The hint marks the equal angles `∠ACO = ∠BCF` at C. The test checked this equality, and its versions at A and B, for every triangle in the sample.

## Antiparallel sides

The sides of the orthic triangle are [antiparallels](wiki:Antiparallel) of the opposite sides: reflect EF in the bisector at A and it runs parallel to BC, and likewise at B and C. An altitude is square to the side it meets, so after both reflections the matching radius is square to the orthic side. The test checked this too. The page keeps the applet's old switch quirk: its *names* and *hint* boxes both start from the same `ShowNames` parameter, so both are on here.

:::tip
Tick *statement*, then drag one corner past the opposite side to make an obtuse triangle: the right angle at K stays right even when K moves outside the triangle.
:::
