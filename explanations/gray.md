---
game: A table of counting numbers, each in binary and beside a Gray code, where only one digit changes from row to row; there is nothing to win or lose.
howToPlay: "Press + or &minus; to show 2 to 15 digits. Watch the Gray code column: every row differs from the one above it in a single digit."
---

The third column is not the binary number again: it is a [Gray code](wiki:Gray_code). Moving down the table flips exactly one digit each time, and that small rule turns out to be both useful and beautiful.

## One digit at a time

An `n`-digit Gray code is a list of strings of `n` zeros and ones in which any two neighbours differ in a single position. The applet builds it by reflection: start with `0` and `1`; to go from `n&minus;1` digits to `n`, put a `0` in front of the list in order, then a `1` in front of the list backwards. For `n = 2` that gives `00, 01, 11, 10`.

Why does the join work? The first half ends with `010&hellip;0` and the second half begins with `110&hellip;0`, which differ only in the first digit; inside each half the property holds by induction. The logic test checks every one of the `2<sup>n</sup>` codes for each `n` from 2 to 15: all have `n` digits, all are distinct, and every neighbouring pair differs in exactly one bit.

## The same list as a formula

Count from `0` and the code at place `i` is `i XOR (i &gt;&gt; 1)` (the number xor half of itself). For `i = 6`, that is `110 xor 011 = 101`. The logic test compares this formula with the reflected construction for every code at every size, and they agree. The list is even a cycle: after the last code, `100&hellip;0`, the first, `000&hellip;0`, differs in one digit too, so the `2<sup>n</sup>` codes close into a ring.

## Why it is useful

In ordinary binary, 7 is `0111` and 8 is `1000`: every one of the four digits changes. That is exactly what a mechanical dial or a [rotary encoder](wiki:Rotary_encoder) must avoid, since a single misread position would be badly wrong. In Gray code only one digit changes at a time, so a misread is at most one step off. The same idea arranges the cells of a Karnaugh map, and Gray codes appear in error-correcting codes and in puzzles such as the Towers of Hanoi.

## Every string exactly once: de Bruijn

Write all `2<sup>n</sup>` codes one after another and you get a string of `n&middot;2<sup>n</sup>` digits with many repeats. How short can a string be that contains every `n`-bit word exactly once as a window? The answer is `2<sup>n</sup> + n &minus; 1`: for `n = 4`, `0000100110101111` plus `000`. The logic test searches for the shortest such string at `n = 1` to 4 and finds exactly that length. Wrapping such a string into a ring gives a [de Bruijn cycle](wiki:De_Bruijn_sequence), and there are `2<sup>2<sup>n&minus;1</sup> &minus; n</sup>` of them: 1 for `n = 2`, 2 for `n = 3`, 16 for `n = 4`, which the logic test confirms by trying every string of length `2<sup>n</sup>`. For `n = 2` the article's example is `00011110`: the overlapping windows give &ldquo;00&rdquo; twice (the two share the middle of the run of three zeros) and &ldquo;11&rdquo; three times. And a de Bruijn cycle written from its run of `n` zeros ends with the `n&minus;1` zeros copied from the front, which is why it is called a *cycle*.

:::tip
Set the table to 4 digits and follow the highlighted digit down the Gray column: it moves like a bouncing ball, one place at a time. Can you predict which digit changes in the next row?
:::
