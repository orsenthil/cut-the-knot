---
game: Build a hidden polygon from a set of centres and turning angles.
howToPlay: Drag a centre to move it, or change its angle in the boxes. The polygon appears when the angles allow it.
---

Three centrest of squares on a triangle determine the triangle. The same trick works for any number of points and angles.

## Spin the point around

At each centre M<sub>i</sub>, rotate a point by the angle a<sub>i</sub>. Doing this for all centres composes into a single [rotation](wiki:Rotation_(mathematics)) by the total angle. If the total is not a multiple of 360°, that rotation has one fixed point — and it is the first vertex A<sub>1</sub> of the hidden polygon. Rotate A<sub>1</sub> by each angle in turn to find the other vertices.

## Why the triangles fit

Each rotation about M<sub>i</sub> sends A<sub>i</sub> to A<sub>i+1</sub>, so those two points are the same distance from M<sub>i</sub> and the angle between them is exactly a<sub>i</sub>: the triangle is isosceles as required. The logic test checks this on hundreds of random centre sets and angle triples, and covers the page's 60°, 90° and 180° examples.

## When it breaks

If the angles add to a multiple of 360°, the composite rotation is a translation or the identity: there is no single fixed point, so the construction has no unique answer. The page asks why; the fixed-point equation `(I &minus; R)F = t` has no solution because `I &minus; R` is singular exactly in that case.

:::tip
Set all three angles to 90° (the squares problem), then set them to 60° (equilateral triangles). What changes?
:::
