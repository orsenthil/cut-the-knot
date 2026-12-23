---
game: Drag the corners of triangle ABC or the green dot D and watch the three yellow dots stay lined up on one straight line. There is nothing to win or lose.
howToPlay: Drag any coloured handle, or focus it and use the arrow keys. Tick the boxes to show names, the right angles, the straight line or the circle hint, then press Reset to start again.
---

Start with any triangle `ABC` and any point `D`. Join `D` to each corner, then turn each segment by 90° at `D` until it meets the opposite side line: `DE ⊥ DA` with `E` on `BC`, `DF ⊥ DB` with `F` on `CA`, and `DG ⊥ DC` with `G` on `AB`. No matter where you put `D`, the three points `E`, `F`, `G` are [collinear](wiki:Collinearity).

## A quick proof with Menelaus's theorem

Because `∠ADE = 90°`, the ratio of areas `ΔDBE / ΔDEC` gives the signed ratio along side `BC` as `BE / EC = -(DB · cos ∠ADB) / (DC · cos ∠ADC)`. Writing the same expression on sides `CA` and `AB` and multiplying all three together cancels every length `DA, DB, DC` and every cosine, leaving `(BE/EC)(CF/FA)(AG/GB) = -1`. By [Menelaus's theorem](wiki:Menelaus%27s_theorem), `E`, `F` and `G` lie on one line.

## Simson line in disguise

Tick *hint* to see the geometric picture behind the page's title. Draw the three [circumcircles](wiki:Circumcircle) `C(DFG)`, `C(DGE)` and `C(DEF)`, and call their centers `A'`, `B'` and `C'`. Any two of these circles meet at `D` and one of `E, F, G`, so the line joining their centers is the perpendicular bisector of that chord: `B'C'` bisects `DE` at `Eₘ`, `C'A'` bisects `DF` at `Fₘ`, and `A'B'` bisects `DG` at `Gₘ`.

That makes `Eₘ, Fₘ, Gₘ` the feet of the perpendiculars dropped from `D` onto the three sides of triangle `A'B'C'`. Because `E, F, G` are collinear, their midpoints with `D` are collinear too — so by the converse of the [Simson line](wiki:Simson_line) theorem, `D` always lies on the grey circumcircle of `A'B'C'`, and `EₘFₘGₘ` is its Simson line. Scaling by 2 from `D` carries that Simson line onto the dashed line `EFG`.

## Maxwell's theorem and the point D'

Since `B'C' ⊥ DE` and `DE ⊥ DA`, the side `B'C'` is parallel to `DA`; likewise `C'A' ∥ DB` and `A'B' ∥ DC`. By [Maxwell's theorem](wiki:Maxwell%27s_theorem_(geometry)), the three lines through `A', B', C'` parallel to `BC, CA, AB` (the dotted lines in the hint) meet at a single point `D'`. Tested across 200 triangles, `D'` always lies on the line `EFG` as well.

## Corrections to the original page

The original cut-the-knot page stops at "... to be continued ..." and has three small slips that our logic test checked directly: its problem text cyclically permutes the names `E, F, G` relative to the applet (which pairs `A` with `E`, `B` with `F` and `C` with `G`); its solution names the center line of `C(DFG)` and `C(DGE)` as `B'C'` when their centers are `A'` and `B'` (so the line is `A'B'`); and its closing line says "The four points `A, F, G`, and `D'` are concurrent", where the true statement is that the four points `E, F, G` and `D'` are *collinear* (`A` lies far off line `EFG`, and `A, F, G, D'` are neither collinear nor concyclic in general).

:::tip
Tick *statement* and *hint*, then drag `D` around the grey circle through `A', B', C'` — watch the white dot `D'` ride along the dashed line `EFG`.
:::
