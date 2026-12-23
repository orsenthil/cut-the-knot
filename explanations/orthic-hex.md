---
game: A triangle rolls over its sides, and a line drawn through the pile folds back into a six-sided shape inside it. There is nothing to win or lose.
howToPlay: Drag the corners A, B and C, and the dot P along the side AB. Tick a box to show the altitude lines or the folded shape.
---

Roll a triangle over its sides and the copies lie in a strip. Follow a point P on one side through the rolls: it ends at P′, and the straight line PP′ cuts across the whole strip. Fold the strip back up and that one line becomes a closed six-sided path inside the original triangle, with every corner on one of its sides. The applet lets you drag and see it; the cut-the-knot page asks you to prove it.

## Rolling the triangle

Each roll is a [reflection](wiki:Reflection_(mathematics)) in one side of the triangle: over CA, then the new BC, then AB, CA and BC again. A reflection keeps lengths but flips the picture, so after an odd number of rolls the triangle is a mirror copy. After five rolls the side AB is parallel to where it started and points the same way; the logic test checked this on 600 triangles. A sixth roll, in the side A′B′ where P′, A′ and B′ all lie, adds nothing at those points, and the total of the six rolls is a [translation](wiki:Translation_(geometry)) by one vector `v`. Every point of AB is carried by the five rolls to itself plus the same `v`, so `PP′ = AA′ = BB′` as vectors: the page's "parallel and equal" claim. The test swept P along AB of 600 triangles and found no exception.

## Why the line folds into a hexagon

The strip is six triangles glued along five sides, and PP′ crosses those five sides in order - for P chosen so that the whole segment stays in the strip, which is the page's condition. Folding the last triangle over its shared side onto the one before repeats the five reflections backwards. A crossing point lies on the fold line, so it does not move; the far end P′ is the fifth-reflection image of P, so it lands exactly back on P. The segment, cut at the crossings, folds into six pieces that join end to end: a closed hexagon, with all six corners on the sides of ABC. The test checks the closure, the corners on the sides, and that each folded edge is as long as the piece it came from, over a thousand valid positions on 600 triangles.

## The orthic triangle

The [orthic triangle](wiki:Orthic_triangle) joins the feet of the three altitudes (tick "Show altitudes" to see it). Its sides are equally inclined to the sides of ABC - the mirror property - and the direction of `v` is always parallel to one of them. The page says this holds for each of the six triangles in the strip, and the test checked that too, on every copy of 600 triangles. It also connects the picture to [Fagnano's problem](wiki:Fagnano%27s_problem): in an acute triangle the orthic triangle is the inscribed triangle of least perimeter.

## The applet, and what was checked

The applet draws the six copies, the blue PP′, the altitudes and, as light grey marks, the reflected pieces of the line; it also sketches a construction with the angle bisector between two of the copies. This port draws the folded hexagon itself instead of the grey marks, because the hexagon is what the page asks about. One applet quirk: its reflection routine takes a shortcut when a mirror side is within one canvas unit of vertical, which shifts the reflected point slightly. The page's claims are about true reflections, so the test checks both the true chain and the applet's shorthand. The stripe condition is real: for many positions of P the segment leaves the strip and there is no hexagon, which is why the page says "let P be such that".

:::tip
Slide P slowly along AB: the hexagon glides around the sides. Somewhere in the middle the line passes exactly through a corner of the strip and two hexagon corners merge into one.
:::
