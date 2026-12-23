---
game: Move the corners of a triangle to explore a square hidden among its three side lines; there is nothing to win or lose.
howToPlay: Drag the dots A, B and C, or focus a dot and use the arrow keys. Tick the boxes to show the names, the small inside triangle, the upright lines or the square.
---

A square has four corners but a triangle has only three side lines. So two corners of an inscribed square must share a side line. Here is how the triangle itself tells us where those two corners go.

## Start with the small triangle

Drop each altitude of `ABC` onto the opposite side. Their feet `Ha`, `Hb`, `Hc` form the [orthic triangle](wiki:Orthic_triangle), and the three altitudes meet at the [orthocenter](wiki:Orthocenter) `H`. The side `HaHb` of that small triangle crosses the side line `AB` at `L`. The applet builds every point this way: intersect two lines, then intersect two more.

## Why the square is centred at L

Through `L`, draw the line at right angles to `AB`. It meets `AC` at `Lb` and `BC` at `La`. The page claims these two points are equally far from `L`. The logic test tried 6,000 random triangles and, wherever the construction is defined, the relative difference `|LLa| - |LLb|` stayed below `1e-7`. A quarter [turn](wiki:Rotation) about `L` then carries `La` and `Lb` onto the line `AB`, giving the other two corners of a [square](wiki:Square_(geometry)). If `r = |LLa| = |LLb|`, the square's side is `r√2` and its diagonal `LaLb` is `2r`; the test checked both on all 6,000 triangles.

## Three centres, one line

Do the same on `BC` and `CA` and you get two more centres, `M` and `N`, each the middle of another square with a pair of opposite corners on that side line. The page says `L`, `M` and `N` are always on one straight line, the *orthic axis*. The test found their [collinearity](wiki:Collinearity) on every one of a 100-triangle grid, with the area of triangle `LMN` below `1e-6` of the square of the original triangle's longest side. Tick "Show square" to see the line through `M` and `N`; the original applet did not draw it.

## What the page really claims

"Two ways to inscribe a square" means two *types*: two neighbouring corners on one side line, or two opposite ones. It is not a count of two squares — this page studies the second type, and each of the three side lines gives one centre of that type. The live page still has the full explanation but no longer runs the Java applet in a browser, so this port follows its text together with the applet's bytecode. The page embeds the applet twice, with `Show=0` and `Show=1`; this page starts like the second (names on, everything else off). The bytecode also keeps two unused helpers from a sibling applet; they draw nothing. When two lines are parallel the Java code returns a point with `NaN` coordinates and extends the orthic side instead — this page hides the undefined square and says so in the status line.

:::tip
Try dragging one corner until the triangle has a right angle: the centre `L` disappears because two lines become parallel. Then nudge the corner back and watch the square reappear.
:::
