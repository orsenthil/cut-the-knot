---
game: This is a picture of equal bottles packed in a rack, not a game with a winner; the surprise is how the top row lines up.
howToPlay: Drag a bottle in the bottom row, or focus it and use the arrow keys. Change the bottle count or the size slider, and click a bottle in the second row to colour the chain of the proof.
---

A rack of equal bottles hides a surprise: however unevenly the bottom row is spaced, the top row of a tall enough stack comes out level, until the bottles are too far apart. This is the applet from Nathan Bowler's *Bottles in a Wine Rack: Proofs and Generalizations* page at cut-the-knot.org; the live page still carries the old Java applet, which browsers can no longer run.

## Rows that alternate

With N bottles on the floor the applet draws `2N-1` rows: N, N-1, N, N-1, ..., ending with N again. Each bottle rests in the hollow above two bottles, so its centre is `2r` from both: three equal [equilateral triangle](wiki:Equilateral_triangle) sides when the two below just touch, and every row then rises by `r√3`. When the bottles below are further apart the new one sits lower, which is exactly what tilts the stack. N runs from 3 to 10, the range of the applet's spinner, and the floor row starts with its end bottles against the walls.

## The slider changes the bottle size

Let the walls be `d` apart. At 0 the radius is `d/(2(N+1))`: exactly the size at which an `(N+1)`st bottle would just fit on the floor; at 100 it is `d/(2N)` and N bottles exactly fill the floor. In between the applet interpolates linearly: `r = d/(2(N+1)) + (d/(2N) - d/(2(N+1))) · p/100`. The Java scrollbar is built with maximum 105 and visible width 5, so its thumb only ever reaches 100; this port uses 0 to 100. Moving the slider first pushes the bottom bottles apart using the old radius and only then sets the new one, an order the port keeps exactly.

## Why the top row lines up

Bowler's condition, with unit diameter (`2r = 1`), is that any two adjacent bottom bottles be at most `√3` apart, that is `d ≤ 2√3·r` in general. The page proves this necessary and sufficient for the stack to behave. The logic test tried every N from 3 to 10, every slider value, and every interior bottle dragged across the floor, plus random floor arrangements: whenever the bottom bottles did not overlap, the top row was level exactly when the condition held. When it fails, the page conjectures that the two top bottles are still level with one another, with everything left of them level and everything right of them level. The test found exactly two adjacent highest bottles in every tilted case and at most three shelves, so those claims hold for the applet's construction.

## The chain you get by clicking

Clicking a second-row bottle draws the chain of Bowler's proof. Each bold side is a side of a [rhombus](wiki:Rhombus) made of four touching bottles; the faint sides are the other sides of those rhombi and the bases of [isosceles triangles](wiki:Isosceles_triangle) against the walls. The chain runs from the pair of bottom bottles you clicked up to a pair in the top row. For every N and every second-row bottle the logic test checked that the port draws exactly the chain a second, literal transcription of the applet's bytecode draws, that it is one connected chain, and that every bold side joins two touching bottles. The page says the clickable bottles have a red centre; the applet paints only the first of them red while all are clickable, so the port marks them all. One quirk is kept: the whole stack is computed inside a silent catch, so if a tangent cannot be found the drawing simply stops instead of reporting anything.

:::tip
Try N = 6, drag a middle bottle far to one side and watch the top row split into shelves; then click the second-row bottle nearest the gap and follow its chain to the top.
:::
