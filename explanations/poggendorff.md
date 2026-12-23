---
game: A white bar on the left seems to point at one of four coloured bars on the right, and there is nothing to win or lose.
howToPlay: Drag a dot, or focus one and use the arrow keys (Shift for bigger steps), to change the bars. Press 1 to 4 to choose a coloured bar, Show guide to see the straight path, and Reset to start over.
---

Five slanted bars, one straight path, and a guess that is surprisingly hard to make. This is Poggendorff's second illusion: the white bar really does point at exactly one of the four coloured bars, but the eye is slow to see which.

## The claim, as the page makes it

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Poggendorff.shtml) still carries the original applet tag, `CODE="Poggendorff" WIDTH=500 HEIGHT=450` with a black foreground and a white background, and the same words as when it was written. They say: <q>A gap between the parallelogram on the left and those on the right seem to fool they into thinking which one the right is a continuation of that on the left. The effect is more pronounces when the parallelograms are thin and short and the gap between them is small. Naturally.</q> The Java VM no longer runs in browsers, so the page's applet notice is all that remains of the moving picture; this port rebuilds it from the archived bytecode. "More pronounces" is a typo for "more pronounced". That sentence is about [optical illusion](wiki:Optical_illusion), a claim about how a picture looks; no coordinate can measure it. The geometry underneath can be measured, and that is what the logic test does.

## What the applet draws

The three scrollbars run from 10 to 100. With board width `W` and height `H`, Draw() first makes the three sizes `len = round(W·Length/200)`, `hgt = round(W·Height/1000)` and `gap = round(W·Gap/1000)`, then one common slant

> `slope = (H − N·(hgt + gap) − gap) / (W − 20)`

Every [parallelogram](wiki:Parallelogram) has vertical ends of height `hgt` and two parallel slanted sides: DrawPara adds the corners `(x, y)`, `(x, y+dy)`, `(x+dx, y+dy+round(dx·slope))` and `(x+dx, y+round(dx·slope))`. The white bar sits at `(10, gap)`. The four right bars sit at `(W−10, H−gap−i·(gap+hgt))` for `i = 0..3`, coloured green, yellow, red and blue, and each has `dx = −len, dy = −hgt`. N only changes the slant, never which five bars are drawn. A faithful quirk: the bytecode defines a DrawFatLine method but never calls it, so no separate fat diagonal is painted. Another: the Gap scrollbar sets the vertical margin and the spacing between the right bars, not the empty space between the left and right groups.

## Which bar is the true continuation

Extend the white bar's top edge as a straight line of slope `slope`. At the right bars' left end, `x = W−10−len`, it predicts the height `gap + slope·(W−20−len)`. Coloured bar `i` has its lower edge of the same slope passing through `(W−10−len, H−gap−i·(gap+hgt)−hgt−len·slope)`. Substituting the formula for `slope` makes these two heights equal exactly when `i = N−1`. So choice 1 lines up with green, 2 with yellow, 3 with red and 4 with blue. The test checked that at all `91·91·91·4 = 3,011,164` settings of the three scrollbars and four choices: the chosen bar's [collinearity](wiki:Collinearity) error stayed below `1e-10`, while every other bar was at least 10 board units away. It also compared all five polygons with a second transcription of Draw() at those settings and at 5,000 random settings on other board sizes. With the opening values the heights are 435, 405, 375, 345 and the four errors are −30, 0, 30, 60.

## Why the eye disagrees

The bars are short and end abruptly, and the eye joins the near ends instead of following the slant across the empty middle. The page says the trick is strongest when the bars are thin and short and the gap small; the test cannot measure "strongest", but it did check that even at the smallest Length, Thickness and Gap the chosen bar is still the exact [parallel](wiki:Parallel_(geometry)) continuation. One honest wrinkle: the drawn corners are rounded to whole pixels, so at extreme settings the line through the drawn white edge misses the drawn coloured edge by up to 9.4 board units, even though the underlying slope is exact. Press Show guide to see the line the eye is looking for. This page is a variant of the other [Poggendorff illusion](wiki:Poggendorff_illusion) the page links to; its own reference is *The Mind's Eye*, Readings from Scientific American, W. H. Freeman and Company, 1986.

:::tip
Set Length, Thickness and Gap all to 10, then press 1, 2, 3 and 4 in turn and press Show guide each time: the dotted line swings to a different bar while the five bars themselves hardly change.
:::
