---
game: Every square shows a number, and in its corner the average of the numbers around it.
howToPlay: Click the right half of a square to make its number bigger by one, the left half to make it smaller. Arrow keys move between squares, and + and &minus; change the focused square.
---

Look at the small number in the corner of a square. It is the [average](wiki:Arithmetic_mean) of a handful of the big numbers, written as a fraction when it is not a whole number. Change one big number and several small numbers move at once: this page is about seeing exactly which ones, and by how much.

## What the small number is

Add up the counted squares, then divide by how many of them there are. If the counted squares hold 12, 9 and 8, the average is `(12 + 9 + 8) / 3 = 29/3`. The answer is often written as a reduced [fraction](wiki:Fraction): `12/9` is written `4/3`, dividing top and bottom by their [greatest common divisor](wiki:Greatest_common_divisor), 3. When the division comes out exact the small number is a whole number, with no &ldquo;/1&rdquo; showing. Fresh numbers are dealt from 0 up to one less than Max: with Max 20 the dealt numbers are 0 to 19, and 20 itself never appears until you press a square up to it.

## Corners count fewer squares

Each average reaches into a [neighbourhood](wiki:Neighborhood_(mathematics)) of nearby squares, and squares outside the grid are not counted at all &mdash; there is no wrap-around and no padding with zeros. So the count depends on where the square sits. With 8 neighbours and the square itself included, a corner averages 4 squares, an edge square 6, and a square in the middle 9. Turn Self included off and those counts drop by one: 3, 5 and 8. With 4 neighbours (up, down, left, right) the counts are 3, 4 and 5 with the square itself, and 2, 3 and 4 without it. Even in the smallest grid, 2 by 2, every average counts at least 2 squares, so no average ever divides by zero.

## An average stays inside its numbers

An average can never be bigger than the biggest counted square, nor smaller than the smallest: `min &le; average &le; max`. If every counted square is at most 19, the average is at most 19 however the squares are rearranged. A grid where every square holds the same number `k` is perfectly calm: every small number is also `k`, in every mode, at every size. That holds only for truly constant grids &mdash; one different square pulls the averages of all its neighbours towards itself.

## Pressing a square ripples outwards

Pressing the right half of a square adds 1 to it, and that single press raises exactly those averages that count the pressed square: the outlined squares around it, plus itself when Self included is on. Each such average rises by 1 divided by its own count. A corner average over 3 squares jumps by a third, while a middle average over 9 squares creeps up by a ninth. There is a matching symmetry: a square in the middle is counted by 9 averages (or 8, 5 or 4, following the mode), exactly as many as its own average counts squares. Press a corner square and it nudges fewer averages than pressing a middle square, because fewer neighbourhoods reach a corner.

:::tip
Set the grid to 2 rows and 2 columns, 4 neighbours, Self included off. Press one square up again and again: its own average never moves, because a square does not count itself, while the two squares beside it climb.
:::
