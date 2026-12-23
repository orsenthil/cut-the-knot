---
game: Six letters go round a circle, and every order makes a line; try to find the special places where three of those lines meet.
howToPlay: Press the arrows by each letter to change the order, then press Push Pascal. Tick a box to show more points, click a line or point to keep it, and press Remove last to undo.
---

Six dots on a circle can be joined in sixty different orders. Each order gives a straight line, and those lines meet in surprising patterns. The logic test checked the claims below by drawing every order, not just a few.

## One line from six points

Call the dots in some order `a, b, c, d, e, f`. Join the opposite sides: `ab` with `de`, `bc` with `ef`, and `cd` with `fa`. The three crossing points always sit on one straight line, the [Pascal line](wiki:Pascal%27s_theorem). The core holds each line as three numbers `A, B, C` with `Ax + By + C = 0`, so joining two points and crossing two lines are the same small calculation. The test found all 60 orders collinear; four of the applet's starting orders have nearly parallel sides, and those are checked with the applet's own "at infinity" fallback.

## Counting the crossings

The six dots give `6 × 5 / 2 = 15` joining lines, called C-lines. Each crosses six others away from the dots, giving `15 × 6 / 2 = 45` crossing points, or p-points. Each p-point lies on four Pascals and each Pascal carries three p-points, so there are `45 × 4 / 3 = 60` Pascals. The test enumerated all 45 p-points and checked that exactly four Pascals pass through every one. Changing the letters by one step always leaves a valid [permutation](wiki:Permutation): all 720 orderings are reachable this way.

## Where three lines meet

Three Pascals meet at a [Steiner](wiki:Projective_geometry) g-point; there are 20 of them. Three other Pascals meet at a Kirkman h-point; there are 60, three on each Pascal. The page also reports 20 Cayley lines (one g-point and three h-points each), 15 Plücker lines (four g-points each) and 15 Salmon points where four Cayley lines meet. Enumerating the whole picture found 20, 15 and 15 again. The counting is a consequence of [Desargues' theorem](wiki:Desargues%27_theorem): two triangles in perspective from a line are also in perspective from a point.

## Small quirks of the old applet

The applet stores its Pascal as the index pattern `3, 4, 0, 5, 1, 2`, which swaps the ends of one pair compared with `3, 4, 5, 0, 1, 2`; a line does not care which end you start from, so the picture is the same. When two crossings nearly coincide the applet switches to its spare crossing, and when both are at infinity it draws no line at all. Its unused table of h-points for g-points is copied here for faithfulness but draws nothing. This page adds keyboard buttons and drop-downs for the mouse-only C-line and p-point clicks; the rules they use are unchanged.

:::tip
Try pushing two Pascals, then tick g-points and h-points: can you see the green point where three lines meet?
:::
