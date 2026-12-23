---
game: A thick coloured line is built from a triangle, and it never misses the triangle&rsquo;s middle point.
howToPlay: Drag corner A, B or C, or drag inside triangle ABC to move all of it. Tick &ldquo;Show names&rdquo; to label the points.
---

Three old ideas meet here: Napoleon&rsquo;s equilateral triangles, the [Fermat point](wiki:Fermat_point) and the [Euler line](wiki:Euler_line). The thick line is the Euler line of the small triangle BCF, and however you pull the corners it runs through the [centroid](wiki:Centroid) G of the big triangle ABC.

## The picture

On side BC stands an [equilateral triangle](wiki:Equilateral_triangle) BCA&Prime;, with centre A&prime;. The same triangle on each side gives the shapes of [Napoleon&rsquo;s theorem](wiki:Napoleon%27s_theorem), and the three lines AA&Prime;, BB&Prime;, CC&Prime; meet in one point F. M is the midpoint of BC, G the centroid of ABC and G&prime; the centroid of BCF.

From F the side BC is seen at 60&deg; or 120&deg;, so F lies on the circle through B, C and A&Prime; (the dashed circle). That makes A&prime; the [circumcentre](wiki:Circumscribed_circle) of BCF. The Euler line of a triangle joins its circumcentre to its centroid, so for BCF it is the line A&prime;G&prime;.

## Why it passes through G

A centroid cuts a median two to one, so `MG : GA = 1 : 2`. The centre of an equilateral triangle does the same: `MA&prime; : A&prime;A&Prime; = 1 : 2`. So GA&prime; is parallel to AA&Prime;. (The original page writes CG here where it means AG.)

F lies on AA&Prime;, and G&prime; cuts the median FM with `MG&prime; : G&prime;F = 1 : 2`. Shrinking line AA&Prime; towards M to one third of its distance sends A to G, A&Prime; to A&prime; and F to G&prime;. Three points in line stay in line, so `G, A&prime;, G&prime;` are on one straight line.

## Ten lines through one point

There is a second Fermat point, built from equilateral triangles pointing inwards. Drag A across side BC and the triangles turn the other way, so the picture shows it. Take any three of the five points A, B, C and the two Fermat points: N. I. Beluhov showed that all ten Euler lines of these triangles pass through G. The picture draws one of them, and a computer check of thousands of triangles agrees for all ten. The one catch is that an equilateral or a flat triangle has no Euler line of its own, which happens to some of the ten in special shapes.

When a corner of ABC is wider than 120&deg;, the point F here is no longer the point with the smallest total distance to the corners (that is the wide corner itself), but the line still passes through G.

:::tip
Drag A until F lands on a corner, then keep going: watch what the thick line does.
:::
