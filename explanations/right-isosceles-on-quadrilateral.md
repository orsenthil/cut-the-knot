---
game: "This is a picture to explore: a pointed roof sits on each side of a four-cornered shape, and two lines join the opposite tips."
howToPlay: Drag the corners A, B, C and D, or pick one and use the arrow keys. Can you make the tips P and R meet?
---

Each side of ABCD carries a right [isosceles triangle](wiki:Isosceles_triangle) with that side as its longest one. Its tip is the centre of the square you could build on the side. Pull the corners anywhere you like: with all four triangles on the same hand of their sides, the lines PR and QS stay equally long and at right angles. This is [Van Aubel's theorem](wiki:Van_Aubel%27s_theorem).

## Turn one line, get the other

Treat the corners as [complex numbers](wiki:Complex_number) a, b, c, d, going round counterclockwise as in the opening picture. With `&mu; = (1 + i)/2` the tip on AB is `p = (1 &minus; &mu;)a + &mu;b`, and the others follow the same pattern. Writing `u = c &minus; a` and `v = d &minus; b` for the two diagonals of ABCD,

> `r &minus; p = (1 &minus; &mu;)u + &mu;v`
> `s &minus; q = (1 &minus; &mu;)v &minus; &mu;u`

Since `i&mu; = &minus;(1 &minus; &mu;)` and `i(1 &minus; &mu;) = &mu;`, multiplying the first line by i gives `i(r &minus; p) = &minus;(s &minus; q)`. Multiplying by i is a quarter turn, so QS is PR turned through a right angle, for every quadrilateral, even a dented or crossed one. If you go round the corners the other way, all four tips swap to the outside and the same thing holds.

## What the original page gets wrong

The page prints this step as `i&middot;pr = qs` (its formula 6) "in view of" the condition `i&middot;ac = bd`. The sign is wrong: `i&middot;pr = &minus;qs`, and it needs no condition at all. The printed version is true only when QS has no length. So `i&middot;ac = bd` is not what makes PR and QS perpendicular, as the page's argument suggests: it is exactly what shrinks them both to nothing. (The page also says that AC and BD are perpendicular exactly when `i&middot;ac = bd`. That condition asks for more: they must be equally long too, with BD a quarter turn counterclockwise from AC.) The page's listed properties themselves all passed an exact test over every quadrilateral with corners on a 5 by 5 grid. One word needs care: an "internal" triangle is one drawn on the inward side, and in a thin shape its tip can still poke out beyond the opposite side.

## When two tips meet

The first formula is `r &minus; p = &mu;(v &minus; iu)` and the second is `s &minus; q = (1 &minus; &mu;)(v &minus; iu)`. So with the same orientation P meets R exactly when Q meets S: both happen when `v = iu`. The picture then shows the diagonals AC and BD, equal and square to each other. (Here "meet" means closer than one unit of the drawing, as in the applet, which is 400 units wide.)

## Two tips turned outward

Untick Same orientation and Q and S flip to the other side of their sides. Now `p + r = q + s`, so PR and QS share a midpoint and PQRS is a [parallelogram](wiki:Parallelogram). If P, Q and S line up, R must join them. P meets R when `v = iu`, and Q meets S when `v = &minus;iu`. The page notices that when P meets R, the crossing point X of the lines AC and BD also lies on QS, and asks "How come?". Put X at 0, so `a = &minus;tu`, `b = &minus;wiu`, `c = (1 &minus; t)u` and `d = (1 &minus; w)iu` for some real t and w. Then

> `p = r = (1 &minus; &mu;)(w &minus; t)u`
> `q = (1 &minus; &mu;)(1 + w &minus; t)u`
> `s = &minus;(1 &minus; &mu;)(1 &minus; w + t)u`

All of them are real multiples of `(1 &minus; &mu;)u`, so P, Q, S and X lie on one line, at 45 degrees to both diagonals.

:::tip
Press Reset, pick corner D and press the left arrow 36 times and the up arrow 42 times (with Shift each press counts ten). P meets R and Q meets S. Then untick Same orientation.
:::
