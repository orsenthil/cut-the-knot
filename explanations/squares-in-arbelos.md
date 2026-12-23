---
game: "This is a picture to explore, not a game to win: two squares hide among the curves, one standing on the bottom line and one leaning over."
howToPlay: Drag the dot C along the bottom line, or focus it and use the left and right arrow keys. Tick the boxes to show point names, extra lines and extra circles.
---

The [arbelos](wiki:Arbelos), or shoemaker's knife, is the region between the big semicircle on AB and the two small ones on AC and CB. Archimedes' [Book of Lemmas](wiki:Book_of_Lemmas) studies the circle that touches all three arcs, here at E, F and D. The page credits Greg Markowsky (2007) with noticing that this old figure holds two squares: NPHG, below the circle's level diameter GH, and CKDI, between C and the touching point D. The line under the picture gives their sides as you drag C.

## The upright square: Pappus

NPHG is clearly a rectangle. It is a square because the centre of the touching circle stands exactly one diameter above AB. This is the first step of the [Pappus chain](wiki:Pappus_chain): put circles one after another into the gap between the arcs on AB and AC, starting from the semicircle on CB, whose centre is on the base. Then circle number `n`, of radius `r<sub>n</sub>`, has its centre at height

> `h<sub>n</sub> = 2 n r<sub>n</sub>`

For `n = 1` that gives `GN = 2r = GH`. The page states the formula without saying plainly where the counting starts: it needs circle number 0 to be one centred on the base line. With `a = AC/2` and `b = CB/2` the touching circle has radius `r = ab(a + b) / (a² + ab + b²)`.

## The leaning square: one point, many circles

The angles at I, D and K are right angles, so CKDI is a rectangle too. To get `CI = CK` the page applies the [intersecting secants theorem](wiki:Power_of_a_point) at C to a string of [cyclic quadrilaterals](wiki:Cyclic_quadrilateral), BKMP, KHFM, EFHG, EGIL and ANLI (EFHG lies on the touching circle; the other four give the "auxiliary circles"):

> `CP·CB = CM·CK = CF·CH = CE·CG = CL·CI = CN·CA`

Together with `AN/NP = NP/PB` and two pairs of [similar triangles](wiki:Similarity_(geometry)), this leads to `MP = GL` and `HM = LN`, so L and M sit opposite each other in the square NPHG. The triangles CLN and MCP are then congruent, so `CL = CM`, and from `CM·CK = CL·CI` comes `CK = CI`.

## A circle on LM, and a chain of ratios

The circle with diameter LM is centred at the middle of NPHG and passes through C. The page says it cuts each side of the square in two points, eight in all, which make two smaller tilted squares. That is right whenever C is off centre. **When C is the midpoint of AB it is not:** L and M are then midpoints of their sides, and the circle only touches each side once, giving four points. The page also lists these equal ratios:

> `AC/CB = LN/GL = CP/CN = HM/MP = AD/DB = AI/IC = CK/KB`

## What was checked, and what changed

A test tries every position of C in quarter steps. Apart from the midpoint case above, the squares, the cyclic quadrilaterals, the products and the ratios all held, and the chain formula held for its first 30 circles. The original Java applet found the touching circle with a general solver that fails when all three centres are in line, so it moved the big circle's centre one pixel off the base. Its squares were therefore out by up to about a third of a pixel; this page uses the exact circle. As in the applet, C stays a little way inside A and B, ticking "auxiliary lines" draws the squares' sides as thin lines among the others, and D is named only with those lines. C starts at a fixed place here (the applet chose one at random near the middle), dragging past a limit leaves C at the limit, the squares are lightly shaded, and the Reset button is new.

:::tip
Tick "names" and "auxiliary lines", then slide C to the middle of AB. What happens to each ratio in the chain?
:::
