---
game: "This is a picture to explore, not a game to win: a big square, a smaller square inside it, and a zigzag line that follows the smaller one."
howToPlay: Move the slider or press the arrow buttons to change how many little steps the zigzag has. Watch what happens to its length.
---

A picture can creep closer and closer to a shape without its [length](wiki:Arc_length) creeping closer too. This applet is the classic example: the zigzag looks more and more like the small square, yet its length never changes.

## Two squares

Let the big square have side `L`, so its [perimeter](wiki:Perimeter) is `S = 4L`. Joining the midpoints of its sides makes the small diamond. The distance between two neighbouring midpoints is `L/&radic;2`, so the small square's perimeter is

> `s = 4L/&radic;2 = S/&radic;2 &asymp; 0.71 S`

The cut-the-knot page says `s = S/2`. That is not right for a midpoint square: the true factor is `1/&radic;2`, about 0.71 rather than 0.5. The logic test checks this directly.

## A staircase on a diamond side

Put `r = L/2`, half the big square's side. One side of the diamond is the diagonal of an `r`-by-`r` square, so it is `r&radic;2` long. The zigzag instead goes across by `r` and down by `r` in little steps. Its horizontal pieces add to `r` and its vertical pieces add to `r`, giving `2r` per side. Four sides make

> `s<sub>n</sub> = 4 &times; 2r = 8r = S`

That does not depend on how many steps you use: the small steps still add up to the same `r` across and `r` down. This is the [invariant](wiki:Invariant_(mathematics)) behind the whole picture.

## More steps, same length

The logic test checks every value the applet allows, `n = 1` to `105`: in each case `s<sub>n</sub> = S`. So the [limit](wiki:Limit_(mathematics)) of the lengths is `S`, not `s`. The curves really do converge — the furthest the zigzag strays from the diamond shrinks like `r/(n&radic;2)` — but their lengths stay at `S`. Converging pictures need not have converging lengths.

## Why the circle is different

Archimedes estimated a circle's circumference with inscribed polygons, and there the polygon lengths do approach the circumference. A circle is smooth: its edges settle down to the curve. Here the zigzag keeps making sharp right-angle detours at every size, so the extra length never disappears. That gap is the [paradox](wiki:Paradox).

:::tip
Try 1 break point, then 105. The picture looks very different, but the zigzag's length never moves.
:::
