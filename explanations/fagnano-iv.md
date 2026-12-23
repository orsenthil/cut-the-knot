---
game: This shows a triangle with a smaller triangle inside it and three pairs of eyes; there is nothing to win or lose.
howToPlay: "Drag the six dots to move the triangles. Tick \"hint\" to show the special feet, and watch the eyes: they open when the inner triangle sits on them."
---

Fagnano's problem asks for the shortest triangle you can fit inside a given triangle. This page takes a surprising shortcut: instead of hunting for the shortest one, it gives a fixed limit that no inner triangle can beat, then shows that one special triangle reaches it.

## The claim on the page

Let `O` be the centre of the [circumcircle](wiki:Circumcircle) of `ABC`, let `r` be its radius, and put `P`, `Q`, `R` anywhere on `BC`, `CA`, `AB`. The page's exact claim is

> `perimeter(PQR) &ge; 2 &times; area(ABC) / r`.

It also says the [orthic triangle](wiki:Orthic_triangle) makes this an equality, and that it is the only inscribed triangle that does. The logic test checked the inequality on 9,000 random configurations and on a 7 &times; 6 grid of triangles with 125 choices of `P`, `Q`, `R` each; no case beat the bound.

## Why the limit holds

Join `O` to `P`, `Q`, `R`. The three quadrilaterals `OPCQ`, `OQAR` and `ORBP` fill `ABC`. The first is two triangles on the common base `OC`. If their heights to that base are `h` and `g`, then its area is `(h + g) &times; OC / 2`, which cannot exceed `PQ &times; OC / 2` and so cannot exceed `PQ &times; r / 2`. The same goes for the other two quadrilaterals. Adding them gives `area(ABC) &le; (PQ + QR + RP) &times; r / 2`, which is the bound above. Tightness needs each inner side to be square to the radius pointing at the opposite corner. The test checked that middle step on thousands of acute triangles and found no exception; for obtuse triangles `O` lies outside, the two dots can be on the same side of `OC`, and that single step can fail even though the sampled final bound still held.

## Why the eyes open at the answer

By Nagel's theorem, the sides of the orthic triangle are square to `OA`, `OB` and `OC`, so every one of those three area inequalities becomes an equality. The little dashed right angles on the board show this. The applet's three pairs of eyes open only when `P`, `Q` and `R` are each within one pixel of a foot of an altitude. The test confirmed equality for more than 1,500 random acute triangles and that each of the three side positions has just one tight spot: the orthic one.

## What the other Fagnano pages do

The [Fagnano problem](wiki:Fagnano%27s_problem) page and Samelson's solution (FagnanoIII) unfold the triangle by reflection, turning the inner triangle into a broken line that is shortest when straight. This fourth solution, Izvolsky's, never unfolds anything: it proves the explicit area-and-radius bound instead. One caution the other pages spell out: in an obtuse triangle the altitude feet fall outside the sides, so the orthic triangle is not inscribed, the test found a clear gap above the bound there, and the area argument above is an acute-triangle proof; in a right triangle the orthic triangle collapses to a segment, so it is not a proper triangle either. The uniqueness claim is about acute triangles.

:::tip
Try ticking "hint", then drag `P` towards the green foot: the right-angle dashes line up and the left eye opens. Repeat for `Q` and `R`.
:::
