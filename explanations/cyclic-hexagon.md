---
game: Six dots sit on one circle and make two triangles; see how three distances across one triangle multiply to exactly the same number as three distances back the other way.
howToPlay: Drag any dot around the circle, or focus a dot and use the arrow keys. Tick the boxes to show names or the extra circles, and press Reset to put the dots back.
---

Six points on one circle can be read as two interlaced [triangles](wiki:Triangle). Drop a perpendicular from each corner of one triangle to the opposite side of the other. The three lengths you get on one side, multiplied together, always equal the three on the other side — even when the points are in a strange order around the circle.

## Three lengths, two products

Name the corners A0, A1, A2 and B0, B1, B2, counting the small index around in a loop. From A<sub>i</sub> we drop a perpendicular to the line joining B<sub>i-1</sub> and B<sub>i+1</sub>, and call that length k<sub>i</sub>. From B<sub>i</sub> we drop one to A<sub>i-1</sub>A<sub>i+1</sub>, and call that length l<sub>i</sub>. The page's claim is

> `k0 · k1 · k2 = l0 · l1 · l2`

Drag the dots: the two numbers under the picture change all the time, but they stay equal. The logic test checks this on 3,000 different arrangements, including orders that make a crossed, non-convex hexagon, and no exception turned up.

## Why a side gives the answer

Here is the useful fact. If P is on a [circumcircle](wiki:Circumcircle) of diameter D and U, V are two more points on it, then the triangle PUV has a [right angle](wiki:Right_angle) at the foot of the perpendicular from P to UV. Comparing areas gives

> `dist(P, line UV) = |PU| · |PV| / D`

Apply this with P = A<sub>i</sub>, U = B<sub>i-1</sub>, V = B<sub>i+1</sub>, then do the same with the letters swapped. Multiply the three results for each family and every chord of the hexagon appears exactly once:

> `∏ k<sub>i</sub> = ∏ l<sub>i</sub> = (a0 · a1 · a2 · a3 · a4 · a5) / D³`

Here a0 through a5 are the six sides of the alternating hexagon and D is the circle's diameter. That is the page's formula (4), also confirmed over the same 3,000 arrangements. Near a coincidence of two vertices the applet's own drawing code snaps the perpendicular foot to the vertex; the formula is meant for distinct vertices.

## The circles in the proof

Tick &ldquo;circles on sides&rdquo;: each side of the hexagon becomes the diameter of a circle, so its radius is half that side. Tick &ldquo;circles on radii&rdquo;: each vertex carries a copy of the big circle shrunk by a [homothety](wiki:Homothety) of factor one half, radius R/2. Two circles that meet in a chord of length c and have radii r1 and r2 obey the page's lemma

> `c = r1 · r2 / R′`

where R′ is the circumradius of the triangle formed by the two circle centres and one meeting point; the test checks this lemma on 600 pairs of circles. One detail of the page is worth flagging: its intermediate formula (2) prints P<sub>i+1</sub> and Q<sub>i+1</sub>, but with the indices used here the correct partners for k<sub>i</sub> and l<sub>i</sub> are Q<sub>i-1</sub> and P<sub>i-1</sub>. As printed it fails in almost every configuration; shifted by one it is exact. The final products (1), (3) and (4) are unaffected, because a product does not care which way round the indices run.

## More than six points

The same idea needs no convexity: the six dots may sit on the circle in any order, so the picture is really a statement about two triangles sharing a circle. It also works for two n-gons on one circle with n at least 3: multiply the distances from every corner of one n-gon to the line through its two neighbours in the other n-gon, and you get the product for the other direction. The check runs 500 arrangements each for n = 4 and n = 5, and the equality and the corresponding side formula hold there too.

:::tip
Try this: put A0 almost on top of B1, then pull it away. Watch the products dip towards zero and climb back, staying equal the whole time.
:::
