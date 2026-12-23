---
game: Look at a still picture of squares and grey dots, and see whether the dots seem to flash.
howToPlay: Let your eyes wander over the picture. Move the sliders, or tick Switch colors, and look again.
---

Nothing in this picture moves or blinks: it is drawn once and stays as it is until you touch a control. The original page says that as you move your eyes around, the circles appear to flash. That is a report about what viewers see, an [optical illusion](wiki:Optical_illusion); no test of the drawing can confirm it, and people and screens differ.

## What is painted

With `N` squares in a row there are `N²` squares and `(N + 1)²` discs: 64 and 81 at the start. Only `(N − 1)²` discs sit on a full crossing between four squares. The other `4N` sit around the border. Up to Part 78 the edge of the board cuts every one of them; with very thin bars some fit inside the margin.

If `d` is the shorter side of the board less 20 pixels, a square is `s = d × Part / 100 / N` wide before rounding, where *Part* is the *Square size* slider. All pixel counts here and under the picture are those of the original 360 by 358 board, which is scaled to fit your screen. The squares are spread so that the margins stay the same, to within a pixel, whatever their size. The discs are always the same light grey. *Switch colors* swaps only the other two colours.

## A circle around a square

Where two bars of width `g` cross, they share a small square. By the [Pythagorean theorem](wiki:Pythagorean_theorem) its corners are `g / √2` from its centre, so the circle with that radius goes through all four. The applet takes `radius = round(gap / √2)`, where `gap` is the rounded bar width plus one pixel. Each disc therefore covers its crossing and bulges into the four bars, about one and a half times as wide as a bar: 18 pixels across bars of 11 or 12 at the start.

Whole pixels make the fit inexact. At Part 1 to 99 the rim passes within about 3½ pixels of the four neighbouring corners. The applet also paints square by square, so squares painted after a disc trim any part of it that reaches onto them.

## Squeezing the bars

Neighbouring discs run into each other when `2 × radius` exceeds the distance between their centres, `s + g`. With `radius = g / √2` that means `s &lt; (√2 − 1) × g`. In whole pixels it happens up to Part 45 with 2 squares in a row and up to Part 31 with 8 or 10. At Part 0 the squares are gone and the discs cover the board in grey (with 7 or 9 in a row, rounding leaves four specks of background). At Part 100 the bars have all but vanished and each disc is 2 pixels across.

## What your eyes add

The original page puts this under the heading "Hermann's Illusion". The [Hermann grid](wiki:Grid_illusion), described in 1870, shows steady grey smudges at the crossings of plain bars. The scintillating grid adds discs, and its spots seem to flicker as the eyes jump about.

The page calls it a recent discovery, observed by Michael Schrauf and E. R. Wist in 1997. Their 1997 paper in *Vision Research* had a third author, Bernd Lingelbach, and it was not the first sighting: J. R. Bergen showed a weaker form in 1985, and Bernd and Elke Lingelbach found it again in 1994. The usual published picture has black squares, grey bars and white discs, with dark spots seen inside the discs. This applet's colours are different (white bars and grey discs, or black bars after switching), so do not be surprised if the effect is faint for you. Explanations often start from how nerve cells compare light and dark in neighbouring places ([lateral inhibition](wiki:Lateral_inhibition)), but the matter is not settled, and nothing here tests it.

:::tip
Try Switch colors, then fix your eyes on one disc and notice what the others do. Next, slide Square size slowly from 90% down to 30% and watch for the size where the effect is strongest for you.
:::
