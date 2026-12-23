---
game: "This is a 3-D puzzle picture: glue a regular tetrahedron onto a square pyramid and count how many flat faces the combined shape really has."
howToPlay: Drag the picture or the Turn dot to spin the shape, drag the Slide dot to pull the pyramids apart, and use the buttons to add the third pyramid or turn the faces transparent.
---

This problem famously appeared on the 1980 Preliminary Scholastic Aptitude Test (PSAT): take a [square pyramid](wiki:Square_pyramid) and a [regular tetrahedron](wiki:Regular_tetrahedron) whose edges are all equal, and glue a triangular face of one onto a triangular face of the other. How many faces does the resulting solid have?

## Why 5 + 4 &minus; 2 = 7 is wrong

A square pyramid has 5 faces and a tetrahedron has 4 faces. Gluing two triangles together hides 2 faces inside the solid, so the test makers marked `5 + 4 &minus; 2 = 7` as the answer. A high-school student noticed that two pairs of neighbouring triangles—one pair on the front and one pair on the back—become [coplanar](wiki:Coplanarity). Each pair merges into a single flat rhombus, cutting the face count by 2 more: **5 faces in all** (1 square, 2 equilateral triangles, and 2 rhombi).

## Why three pyramids make it obvious

Press **3 pyramids** to place a second identical square pyramid on the other side of the tetrahedron. The two square bases sit side by side on the floor as a `2a &times; a` rectangle, and their two apices sit at the same height `a/&radic;2`, exactly distance `a` apart. The tetrahedron fills the V-shaped gap between them with zero room to spare: all three front triangles lie on the single plane `&radic;2&thinsp;y + 2z = a`, and all three back triangles lie on `&radic;2&thinsp;y &minus; 2z = a`. The logic test checks every vertex and confirms both planes to machine precision, giving 5 distinct faces for both the 2-pyramid and 3-pyramid solids.

## The dihedral angle proof

You can also check the coplanarity with [dihedral angles](wiki:Dihedral_angle). Between two neighbouring triangular faces of an equilateral square pyramid, the interior dihedral angle is `&gamma; = arccos(&minus;1/3) &approx; 109.47&deg;`. Inside a regular tetrahedron, the dihedral angle between any two faces is `&beta; = arccos(1/3) &approx; 70.53&deg;`. Because `&gamma; + &beta; = 180&deg;`, the front faces (and the back faces) meet completely flat with no crease. Likewise, the base-to-side angle of a square pyramid is `&alpha; = arccos(1/&radic;3) &approx; 54.74&deg;`, and `2&alpha; + &beta; = 180&deg;`, which is why the tetrahedron fits snugly between two square pyramids resting on the same table.

## The volume ratio

The original page also asks how the volumes of the square pyramid and the tetrahedron compare. For edge length `a`, the square pyramid has base area `a&sup2;` and height `a/&radic;2`, giving volume `V<sub>sq</sub> = (1/3)a&sup2;(a/&radic;2) = a&sup3;&radic;2/6`. The regular tetrahedron has base area `a&sup2;&radic;3/4` and height `a&radic;(2/3)`, giving `V<sub>tet</sub> = a&sup3;&radic;2/12`. So the square pyramid has **exactly twice** the volume of the tetrahedron (`V<sub>sq</sub> = 2V<sub>tet</sub>`), which the logic test verifies across multiple edge lengths.

:::tip
Switch to **3 pyramids**, turn the shape until you look nearly edge-on along the front slope, and press **Transparent** to see the hidden glued triangles inside.
:::
