---
game: Move the corners of a parallelogram and watch an inner parallelogram split into two pieces whose areas add back to its own; there is nothing to win or lose.
howToPlay: Drag a coloured dot, or focus it and press the arrow keys (Shift for bigger steps). Press Step 0 to Step 4 in order to see why the areas match, tick Show names to label the points, and press Reset to start the proof again.
---

The surprise in this picture is that no side lengths or angles are given. Whatever slant the two [parallelograms](wiki:Parallelogram) have, the inner one breaks into two pieces that fit exactly against the outside corners. The original [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythInPara.shtml) still embeds the Java applet this port follows; its text matches the applet, so the claims below are checked against that version.

## The claim, written out

Let ABCD sit inside MNPQ with A on MQ and B on MN. Draw BK parallel to MQ and AS parallel to MN, and let them meet at Y. The page asserts

> `Area(ABCD) = Area(QAYK) + Area(BNSY)`

The logic test measured all three [areas](wiki:Area) by the shoelace formula on more than 10,000 configurations: a lattice sweep plus random parallelograms with coefficients between 0.05 and 0.95. The worst relative error stayed below `1e-8`. This is Hazard's generalization of the [Pythagorean theorem](wiki:Pythagorean_theorem), published in the *American Mathematical Monthly* in 1929.

## Why the four steps work

Press Step 0 to draw the helper lines. Step 1 slides ABCD to ABFX: both have the base AB and the same height, a fact the page attributes to [Euclid I.35](wiki:Euclid%27s_Elements). Step 2 slides ABFX to YBFW by the same argument. Step 3 uses Euclid I.43: the small parallelograms DUCP and TENS are equal, so SNFW and DTSP have equal area. Step 4 slides DTSP onto QAYK, which is outright equal to it. The test checked each of those equalities, including DUCP = TENS, on every one of the configurations above.

## When both shapes are squares

If MNPQ is a square and ABCD is a square, then coefA + coefB = 1: the two numbers are the fractions of the left and bottom sides used by A and B. Writing `u` for the bottom fraction and `v` for the left one, QAYK is a square of area `u²`, BNSY is a square of area `v²`, and ABCD is the square on the slanted side with area `u² + v²`. That is exactly the familiar diagram of Proof #9; the test verified all three squares at seven fractions and found no error above `1e-9`.

## Small faithful quirks

The applet starts A at 0.6 of MQ and B at 0.3 of MN, and its four outer handles are fixed in y, so they only slide sideways while their opposite corner follows. Any press on the board calls Reset, which switches the proof back to Step 0 without moving the points; this port does the same on a drag. Its AdjustABFromCoef method uses CoefA where CoefB would be expected when moving an outer corner, but Compute immediately rebuilds A and B from the coefficients, so the slip has no visible effect; the core keeps that duplicate use so the two transcriptions agree. Parallel lines are treated as "no intersection" when the determinant is below one pixel, and this port hides those pieces instead of drawing points at infinity.

:::tip
Try pressing Step 0 to Step 4 once, then drag Q to the left until the helper lines disappear; press Reset and watch the four steps restore the equal-area story without moving your points.
:::
