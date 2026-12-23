---
game: Watch a famous picture, the Mandelbrot set, come alive when its colours are turned round and round like a wheel.
howToPlay: Press Cycle to start and Stop to pause. Choose whether the colours run in or out, and whether they go fast or slow.
---

The black shape is the [Mandelbrot set](wiki:Mandelbrot_set). The colours around it are only a label for "how soon does this point fly away", and the cycling shows that the labels are all that the colours are.

## How a point is coloured

For each point `c` of the plane, start with `z = c` and repeat `z → z² + c`. If `|z|²` ever goes above 4 the point is certain to run away to infinity, and the number of rounds it took is its colour index. A point that has not escaped after 85 rounds is counted as inside the set and left black. The test compares this count with a second version for 14,400 points, and checks known points: 0, −1 and −2 stay, 1 escapes after 2 rounds, and 3 is out at once.

## Colour registers

Early graphics cards kept their colours in a table of registers. A picture stored only register numbers, so changing the table recoloured the picture instantly, without redrawing a pixel. Cycling does just that: each colour takes the place of the next one in the 85-colour table (red to blue to green to black), so a point with index 20 gets the colour that index 21 had. After 85 turns the table is back where it was, which the test confirms, and turning in undoes turning out.

## Why it looks like flowing

Neighbouring bands have neighbouring indices, so shifting the table moves every band's colour to the next band. The eye sees the colours travel towards the set, or away from it. The picture itself is unchanged: the black part is exactly the points that never escape, and the sampled picture gives an area of about 1.54, a little over the true 1.5066, because some points that escape later than round 85 are counted as inside.

:::tip
Press Cycle, then switch In and Out. Which direction seems to pull the colours towards the black shape?
:::
