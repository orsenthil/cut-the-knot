---
game: "Five little word problems, each with a blank; the answers are hidden in the blank's menu."
howToPlay: Work out each answer, press the blank, and pick it. A wrong pick is underlined until you find the right one.
---

The applet is not a game by itself: it is a tiny answer blank, a canvas a few characters wide that hides the answer among the words of its `Selection` parameter. cut-the-knot's [arithmetic](wiki:Arithmetic) practice page puts five of them inside small word problems, and it is the only page on the site that still uses it. The PHP that builds each `Selection` is not visible to a reader, so this port writes its own selections; what the applet does with them comes from its code.

## The table behind the menu

Each word of `Selection` is put into a [hash table](wiki:Hash_table). Putting a word that is already there changes nothing, but the applet notices it and remembers that word as the hidden one - the last such word, if several repeat. The popup menu is the table's keys, so every distinct word is offered exactly once, and the word written twice is the one thing the menu cannot show twice.

## The answer is written twice

The blank is an answer checker: the answer is repeated in `Selection` and the menu offers it once among wrong answers, so the arithmetic on the page is the real question. A word beginning with a space is left out of the menu (the applet's `startsWith(" ")` filter), so a spaced copy can sit in the table while staying out of the menu. Two quirks follow from the code: a `Selection` with no repeat counts as right with no choice at all, and a hidden word that starts with a space can never be picked.

## The arithmetic of the answer line

The word is lined up with `ADJUST % 3`: `1` centres it at `(width &minus; textWidth) / 2`, `2` puts it at the right edge, and anything else draws it from the left edge - including a negative remainder, since Java keeps the sign of the number (`-1 % 3` is `-1`). While nothing is picked the applet draws a line across the whole canvas; a picked word is underlined one pixel lower, and only while it is wrong.

## The congratulations

Three phrases - *Well done!*, *Congratulations!* and *Great!* - are shuffled: two different random ones are joined for the dialog's title, and the third appears in its body. The running total is a static field, so it survives from one problem to the next, and each of the page's five blanks carries `NumOfProblemsOnPage = 5`: the total grows by five whenever the last blank is answered, and picking a right word again counts again, because the applet checks the whole page on every right pick. The plural is odd, too: `problem.` up to one, `problems.` after.

:::tip
Before pressing a blank, say your answer out loud. Then look at its menu: is your answer there, and is it the only one you would expect the page to have written twice?
:::
