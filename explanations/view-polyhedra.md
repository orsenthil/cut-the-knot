---
game: "This is a picture, not a game: turn a shape and look at it from every side."
howToPlay: Drag the shape to turn it, or focus it and use the arrow keys. Pick a shape, then press the buttons to show it as a frame or as solid faces, and take a face away with a right click.
---

Every shape on this page is a [Platonic solid](wiki:Platonic_solid): all its faces are the same regular polygon and the same number of faces meet at every corner. There are exactly five, and the applet's own model list (`polyhedraModels/modelList.lst`) names them: tetrahedron, cube, octahedron, dodecahedron and icosahedron. The applet was embedded on cut-the-knot's tetrahedron page with `model=tetrahedron.mkk`; that page now runs a GeoGebra version instead, so the original Java applet is only in the Internet Archive. Its author thanked Meiko Rachimow for the Java details.

## Count the corners, edges and faces

Each solid is a list of corners and a list of faces, each face a ring of corners. Joining every pair of neighbouring corners gives the edges:

> <code>tetrahedron 4 - 6 + 4 = 2 &nbsp; cube 8 - 12 + 6 = 2
> octahedron 6 - 12 + 8 = 2 &nbsp; dodecahedron 20 - 30 + 12 = 2
> icosahedron 12 - 30 + 20 = 2</code>

The tetrahedron page says exactly this: "4 vertices, 6 edges, and 4 faces", "at every vertex meet three faces and three edges", and "4 - 6 + 4 = 2". The logic test checks each claim against the model file, and checks that every edge is shared by exactly two faces, so the surface is closed with no gaps or stray flaps. It also checks the other four solids: the same sum, V - E + F = 2, every time. That number is the [Euler characteristic](wiki:Euler_characteristic) of a sphere, and it stays 2 no matter how you turn or squash the shape.

## Why it is always 2

Look at the edges and faces as a drawing on the surface. Start with one face: a single polygon has `V - E + F = 1` (its `V` corners and `V` edges give `V - V + 1 = 1`). Now glue the other faces on one at a time along a whole edge. Each new face adds one face and one edge and no corner, so `V - E + F` never changes. When every face is glued on, all but one face have been added, so the total is `1 + 1 = 2`. The proof only uses the two facts the test checks: every face is a ring, and every edge is shared by exactly two faces.

## Why there are only five

Let each face have `p` sides and each corner have `q` faces. Counting edge-ends: `pF = 2E` (each face's sides) and `qV = 2E` (each corner's edges). Put those into `V - E + F = 2` and divide by `2E`:

> `1/q + 1/p = 1/2 + 1/E`

So `1/p + 1/q` must be more than `1/2`, with `p` and `q` at least 3. Trying the small values leaves only `(p, q) = (3,3)` tetrahedron, `(4,3)` cube, `(3,4)` octahedron, `(5,3)` dodecahedron and `(3,5)` icosahedron. Nothing else fits, which is why the list stops at five. The test confirms `pF = qV = 2E` for every model.

## Five solids, three pairs of twins

Each solid has a [dual](wiki:Dual_polyhedron): put a corner in the middle of every face and join two when their faces share an edge. The cube's six faces become the octahedron's six corners, and the cube's eight corners become the octahedron's eight faces, with the twelve edges kept: `8 - 12 + 6` becomes `6 - 12 + 8`. The dodecahedron and icosahedron pair up the same way (`20 - 30 + 12` and `12 - 30 + 20`), and the tetrahedron is its own dual, since `4 - 6 + 4` swaps to itself.

## Turning and seeing

Turning the solid is one 3 by 3 [rotation matrix](wiki:Rotation_matrix), the applet's `R = Rx · Ry · Rz`, applied to every corner and every face normal. A rotation keeps lengths and angles, which is why turning can never change the counts or the sum. Drawing uses [perspective](wiki:Perspective_(graphical)): each point is multiplied by `eye / (eye - z)`, so the near side grows and the far side shrinks. With `eye = 3` the effect is plain; with `eye = 10000` it is almost a flat, parallel drawing. The test compares this projection with the applet's formula over hundreds of views, and checks that every distance survives a turn.

:::tip
Turn the dodecahedron until a pentagon faces you, then count: five edges round every face, three faces at every corner. Hide one face and look for the hole.
:::
