---
game: Sixteen rows of fractions are spread across one strip, so every way of writing the same number lines up in one column; there is nothing to win or lose.
howToPlay: Move the pointer across the picture, or Tab to the cursor and use the arrow keys, and watch which fractions light up together.
---

Every fraction can be written in many ways: 3/5 = 6/10 = 9/15. The picture makes that visible: row d holds every fraction with denominator d, and each one sits at its own value along one shared strip.

## Why equal fractions land in one column

A [fraction](wiki:Fraction) p/q has two jobs: it is p parts of a whole cut into q equal pieces, and it is also p divided by q. Cutting the same whole into twice as many pieces and taking twice as many changes nothing: `p/q = 2p/2q = kp/kq` for every k. That is what reducing 2/6 to 1/3 undoes. The picture places p/q at position p/q along the strip, and kp/kq is the same number, so all of its names share one column. The test checks this for every fraction on the board, and checks that 3k/5k is 3/5 for every k up to 100.

## The window is wider than one fraction

The two guide lines are 8 units either side of the pointer, and a fraction lights only when the pointer is strictly within 2 units of its column. So all the names of one number always light together. But the window is 4 units wide and the columns of the bottom row are only 22.5 apart (35 in the applet), so two fractions that are close but not equal can light at the same time: at one spot 1/15 and 1/16 both light. Lighting together is a hint, not a proof. The test checks both facts at every pointer position.

## Adding, multiplying and dividing

Once fractions are parts of the same unit, the arithmetic follows. 1/5 + 2/5 = 3/5: the same unit, so add the counts. For 2/5 + 3/7 use a [common denominator](wiki:Lowest_common_denominator): 2/5 = 14/35 and 3/7 = 15/35, so the sum is 29/35. Multiplying: 2/5 of 3/7 is 6 of the unit &ldquo;a fifth of a seventh&rdquo;, and that unit is 1/35, so 2/5 &times; 3/7 = 6/35. Dividing asks how many 3/7 fit into 2/5: in common units, how many 15 thirty-fifths fit into 14 thirty-fifths, which is 14/15. The explanation page writes the general rule `p/q &divide; r/s = ps/rq = p/q &times; s/r` &mdash; invert the divisor and multiply, with `s/r` the [reciprocal](wiki:Multiplicative_inverse). The test checks all three operations against these formulas for every p, q, r, s from 1 to 12.

## What the applet does, exactly

The original applet lived on the &ldquo;Equivalent Fractions&rdquo; page of cut-the-knot.org. That page no longer runs Java applets in a browser. The applet has no buttons, no score and no win: a mouse move turns the two lines on and letting go turns them off. This port keeps that, scales the picture to fit the screen, and adds the cursor under the rows so the keyboard can reach it.

:::tip
Move the pointer one step at a time near the middle of the bottom row and count how many fractions light at once.
:::
