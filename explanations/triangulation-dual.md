---
game: Cut a many-sided shape into triangles with lines that do not cross, and see the tree that the triangles make. There is nothing to win or lose.
howToPlay: Drag from one corner to another to draw a line, or choose a corner and then another with Enter or a tap. Switch to Rearrange to pull corners into a new shape.
---

Cut any [simple polygon](wiki:Simple_polygon) into triangles with diagonals that do not cross, and put a node in every triangle. Join two nodes when their triangles share a diagonal. The result, the *dual* of the triangulation, always has the same shape of structure, and that is enough to prove a theorem about polygons.

## Counting what you drew

An `n`-gon needs exactly `n &minus; 3` diagonals and is cut into `n &minus; 2` triangles. The angles show why: the triangles' angles fill the polygon's angles exactly, `(n &minus; 2) &middot; 180&deg;` in all. The applet stops asking for diagonals after `n &minus; 3`, and the test confirmed the count for every triangulation of a convex polygon up to `n = 10` (there are 2, 5, 14, 42, 132, 429 and 1430 of them, the [Catalan numbers](wiki:Catalan_number)) and for thousands of random polygons with up to 40 corners.

## The dual is a tree

A triangle has three sides, so it can touch at most three other triangles: every node has at most three neighbours. And the dual has no loop. A loop of triangles would give a closed path crossing diagonals and staying inside the polygon, but a diagonal joins two corners, and a corner sits on the edge of the polygon, so one side of each crossed diagonal would trap a corner (a point of the outside) inside the loop. That is impossible, so the dual is a [tree](wiki:Tree_(graph_theory)). The test checked every claim on each triangulation it built: the dual has `n &minus; 3` edges, is connected, and has no node of degree above three.

## Leaves are ears

A tree with at least two nodes has at least two leaves. A leaf of the dual is a triangle that touches only one diagonal, so its other two sides are sides of the polygon: three consecutive corners `V<sub>1</sub>V<sub>2</sub>V<sub>3</sub>` whose chord `V<sub>1</sub>V<sub>3</sub>` lies inside the polygon. That is an *ear*. Two different triangles of one triangulation never overlap, so the two ears do not overlap either, which is the **Two Ears Theorem** of G. H. Meisters: except for a triangle, every simple polygon has two non-overlapping ears. The test checked it on thousands of random non-convex polygons, finding ears straight from the definition, and found that the leaves of the dual are exactly ears in every case.

Two small corrections to the page. A tree needs only two nodes, not more than two, to have two leaves, and a quadrilateral has exactly that: two triangles, two leaves. And a triangle really is the exception: all three of its corners are ears, and they overlap completely.

## What the applet checks

The applet allows only diagonals that are inside the polygon and do not cross, and after you move a corner it tests again. Two quirks are kept: two lines count as crossing if they meet within two pixels of both segments, and a line joining neighbouring corners gets the message &ldquo;Diagonals should not cross sides.&rdquo; The applet would also let you draw the same diagonal twice; here that is refused.

:::tip
Draw a fan from one corner, then press Reset and draw a triangle in the middle of a hexagon. Count the ears each time: the fan has 2, the middle triangle has 3. Can you find a triangulation of a hexagon with exactly 2 ears that is not a fan?
:::
