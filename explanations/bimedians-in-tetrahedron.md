---
game: "This is a picture, not a game: three lines drawn across a tetrahedron can all pass through one dot."
howToPlay: Drag the four corners, or focus one and use the arrow keys. Turn and tilt the shape with the buttons, and press Show cube to see the box around it.
---

Drag a corner of the [tetrahedron](wiki:Tetrahedron) and the three coloured lines move with it. They keep meeting at one dot, whatever shape you make. The surprise is that for the regular shape the three lines are at right angles, and that there is a simple way to see why.

## Three pairs of opposite edges

A tetrahedron has six edges, and each edge has exactly one edge that does not touch it. So the six edges split into three pairs. Take the [midpoint](wiki:Midpoint) of each edge in a pair and join the two midpoints. Those are the three segments m1, m2 and m3 in the picture: their ends are marked with small violet dots.

## They always meet at the balance point

Put equal weights at the four corners. Their [barycenter](wiki:Barycenter) is the average of the four positions, `G = (A + B + C + D) / 4`, shown as a green dot. The midpoint of AB and the midpoint of CD lie on opposite sides of G at the same distance, so G is the middle of the line between them. The same goes for the other two pairs. That is why the three bimedians always cross at G: the logic test checks all 3,000 randomly generated tetrahedra, and it holds every time.

## When are the angles right?

The page claims that a regular tetrahedron's bimedians are pairwise [orthogonal](wiki:Orthogonality), and the test confirms it: all three angles are 90°. Here is the reason the page hints at. Measure from G, so the corner vectors satisfy `a + b + c + d = 0`. The three bimedian directions are `a + b`, `a + c` and `a + d`. If the four corners are equally far from G, then `(a+b)·(a+c) = |a|² + a·b + a·c + b·c = 0`, and the other two dots vanish in the same way.

The converse is true too. If a bimedian is square to the two edges it joins, its corners must be equally far from G; doing that for all three bimedians makes the four distances equal and the three angles right. The test compares both conditions on thousands of tetrahedra: they agree every time. Press Skew to break the equal distances and watch the angles leave 90°.

## The cube picture

A regular tetrahedron sits inside a [cube](wiki:Cube) at four alternate corners. Each bimedian then joins the centres of two opposite cube faces, so it runs along one of the cube's three directions. Those directions are at right angles, which is the whole claim in one picture. Press Show cube to see it. The applet offsets the tetrahedron's corners by a tiny 0.005 so they stand just outside the cube; the test copies that offset exactly.

The page also notes the wider case of a tetrahedron in a [parallelepiped](wiki:Parallelepiped): the three bimedians follow its three edge directions, so they are at right angles exactly when the box is rectangular — which happens exactly when each bimedian is square to the edges it joins.

:::tip
Press Skew, then turn the shape: the three lines still cross at the green dot, but their angles are no longer 90°.
:::
