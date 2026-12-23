---
whatItShows: "a number turns into three numbers: how many of its digits are even, how many are odd, and how many there are in all."
howToPlay: press a digit to raise or lower it, or change the base or the number of digits, and watch where the numbers end up.
---

OET takes a number and writes down three counts side by side: `E`, how many of its digits are even; `O`, how many are odd; and `E+O`, how many digits there are. Then it does the same to what it wrote, and again, until a number comes back. The applet is Alexander Bogomolny's [OET](https://www.cut-the-knot.org/ctk/March2001.shtml), from his column "The Drills To Play".

## One step, and a number that stands still

In base ten, 123 has one even digit (2), two odd digits (1 and 3) and three digits in all, so one step writes 1, 2, 3: it gives 123 back. A number that maps to itself is a [fixed point](wiki:Fixed_point_(mathematics)). The same works in any base that has the digits 1, 2 and 3, that is base 4 or more.

## Why every base-ten start reaches 123

The next number depends only on `E` and `O`, never on the order of the digits &mdash; only on how many digits there are and how many of them are odd. So a 4-digit number can only become one of five strings: 044, 134, 224, 314 or 404, exactly the five the page lists. With 5 digits the result still has 3 digits; the first length that can give a 4-digit result is 10, and 6-digit results first appear at 20. All of this is checked by trying every split into even and odd digits, up to 40 digits.

For an ordinary number with more than 3 digits, the result is smaller than the number, so the run cannot go on without repeating; and the only 3-digit strings it can reach are 033, 123, 213 and 303, each of which becomes 123. One correction: the applet works on strings of digits, where a leading zero counts as an even digit. The page's "f(n) &lt; n" is about ordinary numbers; for strings it fails, for example `0000 → 404`.

## Other bases: what the page says, and what is true

In every [base](wiki:Radix) from 5 to 36, every starting number settles on 123, as the page says (it excepts bases 2, 3 and 4). The test tried every starting length the applet allows, 1 to 40, and every split into even and odd digits.

The page's claims about the small bases are incomplete, though:

- In base 4 the page found two terminating points, 1310 and 11011. There is a third: 123 (one even digit, two odd, three in all).
- In base 3 the page says there is only 10212. There are three: 10212, 2211 (two even, two odd, 11 in base 3 is four) and 11112 (one even, four odd, 12 is five).
- In base 2 the page lists the two fixed points, 1110111 and 111101001, and a 2-cycle: 1001101010 goes to 1011011010 and back. That is exactly what the test finds.

## Why it always ends in a loop

There are only finitely many strings of a given length, and after one step the string is short: its length is at most about three times the digits of the longest count. So the run must eventually meet a string it has seen before, and from there it repeats &mdash; a [cycle](wiki:Periodic_point) (a fixed point is a cycle of length one). Which cycle it is depends on the base: in base ten there is only 123, while base 2 has two fixed points and one 2-cycle. The applet's page notes that this is the same phenomenon Michael Ecker called a [mathemagical black hole](wiki:Black_hole_(mathematics)).

:::tip
Try base 3 with five digits: can you start somewhere that ends at 2211 instead of 10212?
:::
