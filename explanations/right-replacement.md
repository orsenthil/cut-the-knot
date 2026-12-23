---
game: Count how many numbers to the right of each number match a rule, write those counts as a new row, and keep going. There is nothing to win &mdash; watch what the rows do.
howToPlay: "Click a number's left or right half to change it, pick a rule, then press Compute. Change the length or press Reset to try a fresh row."
---

Write down a row of numbers. Under each number, write how many numbers to its right match a rule. Do it again to the new row, and again. Four simple rules give four very different endings.

## One pass is a count

The rule LT asks for numbers strictly smaller than the one you are standing on; LE also counts equal ones; GT counts strictly larger ones; GE also counts equal ones. The last number has nothing to its right, so it always becomes zero. The rule never looks at the numbers on the left, which is why the tail of a row settles down first.

## Smaller or equal: a staircase

With LE, every row of `n` numbers ends at `n &minus; 1, n &minus; 2, &hellip;, 2, 1, 0`, and it does so after at most `n` rounds. That row is a [fixed point](wiki:Fixed_point_(mathematics)): applying the rule again leaves it exactly where it is. Any row already in that staircase stays there forever.

## Smaller, or greater: two easy endings

With LT the rows also stop, but at a fixed row that depends on where you began. With GT they end at all zeroes: each pass can only lower the numbers, and once every entry is zero nothing can change. The logic test checks both endings for every row of up to four places whose entries are 0, 1, 2 or 3, and for seeded random rows of twelve places.

## Greater or equal: a two-step loop

GE behaves differently. A row of zeros becomes `n &minus; 1, n &minus; 2, &hellip;, 0`, and that row becomes zeros again, so the two keep swapping. More generally the rows usually fall into a [two-row cycle](wiki:Cycle_(mathematics)). The letter from which the applet takes the problem says this was observed in every example tried, not proved; the applet stops after 100 rows if a cycle has not closed. This port follows that rule. Try LT, then switch to GE without changing the row and watch the last two rows alternate.

## What was checked

The test compares every replacement with a second transcription of the applet's four counting methods, and the whole list of rows with a second transcription of its drawing loop and its stopping test, over every short row of small numbers. It confirms the staircase bound, the all-zero ending and the two-step loop on those rows. One detail about reading the display: the final row is shown twice, because the applet draws one more row to notice that nothing changed; the page's "at most n rounds" counts rounds, not the repeated row on screen.

:::tip
Set the length to 4, make the row `1 2 3 4`, and compare LE with GE. Which rule reaches the staircase, and which one keeps two rows alive?
:::
