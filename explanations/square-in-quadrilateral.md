---
game: "This is a picture to explore: a pointed roof stands on each side of a four-cornered shape, and the points halfway between neighbouring roof tips are joined up."
howToPlay: Drag the corners A, B, C and D, or pick one and use the arrow keys (Shift for bigger steps). Can you stop the yellow shape being a square?
---

On each side of ABCD stands a right [isosceles triangle](wiki:Isosceles_triangle) with its right angle at the tip: P, Q, R and S. Take the midpoints K, L, M and N of PQ, QR, RS and SP. However you pull the corners, KLMN is a square. This was problem 11328 of the American Mathematical Monthly, proposed by D. Vartziotis.

## Two lines, then two halves

Each tip is the centre of the square you could build on that side, so [Van Aubel's theorem](wiki:Van_Aubel%27s_theorem) applies (the original page spells it "van Obel"): PR and QS are equally long and at right angles. Now look at triangle PQR. KL joins the midpoints of two of its sides, so it is parallel to PR and half as long. MN does the same in triangle RSP, and LM and NK do it for QS. Four sides, each half of PR or QS, meeting at right angles:

> `KL = MN = PR/2 = QS/2 = LM = NK, and KL &perp; LM`

Tick Hint to see PR, QS, the right angles where they cross, and the matching halves of the sides of PQRS.

## More than the problem asks

The problem says ABCD is [convex](wiki:Convex_polygon) and the triangles are outside it. Convexity is not needed: dented, crossed and flat shapes give a square too, as long as all four triangles are on the same hand of their sides as you walk A, B, C, D. Here, as in the applet, they point outward while the corners run counterclockwise, as at the start, and all turn inward if you pull the shape over to run the other way. Flip just one triangle and the square is usually lost.

With `e` and `f` for the diagonals AC and BD, a convex shape with outward triangles has `PR&sup2; = (e&sup2; + f&sup2;)/2 + 2&middot;area`, so its square never shrinks away. With the triangles inward the sign of the area term flips, and the square can shrink to a single point: exactly when BD is AC given a quarter turn clockwise on the screen.

## Swap the two steps

Do it the other way round: first take the midpoints of ABCD, then stand right isosceles triangles on the sides of that new shape. The original page, citing a theorem of Jesse Douglas, says a square appears in either order. In fact it is the very same square, corner for corner, because each step is an average of neighbouring corners with fixed weights (as [complex numbers](wiki:Complex_number)), and such steps can be done in any order. The midpoints of ABCD always make a parallelogram ([Varignon](wiki:Varignon%27s_theorem)), and the centres of squares on the sides of a parallelogram form a square ([Th&eacute;bault](wiki:Th%C3%A9bault%27s_theorem)).

## About this version

The page's claims all passed an exact test over every quadrilateral with corners on a 5 by 5 grid. The page now shows a different, newer drawing in place of the applet, so the 400 by 250 size comes from the applet's own notes; the board here is a little taller, and corners move in whole units. The problem calls the square JKLM, while the solution and the applet call it KLMN, as here. Names are on at the start, and when two tips are closer than one unit they share a name, as in the applet; the hint's right angles are then left out.

:::tip
Tick Hint and drag corner B across the shape until ABCD crosses itself. Then try to make P land on R: which way round must the corners run?
:::
