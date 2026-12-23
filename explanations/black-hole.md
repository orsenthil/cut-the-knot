---
game: Take a number, raise each of its digits to a power, add them up, and keep repeating with the new number.
howToPlay: Click the left or right half of a blue digit to change it, or focus a digit and use the arrow keys. Change the base, power and number of digits to see where the numbers end up.
---

Pick a number and a power. Replace the number by the sum of its digits raised to that power, then do the same again to the answer, and keep going. For example, squaring the digits of 1127 gives `1&sup2; + 1&sup2; + 2&sup2; + 7&sup2; = 55`, then `25 + 25 = 50`, and so on. The numbers soon stop being new: somewhere a number comes back, and from then on the same block repeats forever. A number that maps to itself is a [fixed point](wiki:Fixed_point_(mathematics)) — a small black hole the iteration can fall into, or a loop it can orbit for good.

## Why a repeat must come

Big numbers shrink. In base ten, a number with four or more digits has at most 81 squares to add per digit, far fewer than the number itself, so squaring the digits makes it smaller; a number with five or more digits likewise shrinks when its digits are cubed. Repeated shrinking always lands below 10000 (for squares, below 1000), and there are only finitely many numbers down there. So a repeat is unavoidable: once a value appears twice, every later value is forced, and the run has settled into a fixed point or a cycle. The run shown here stops after 150 steps, and at the largest bases and powers that may not be long enough for a repeat to show yet — that is when the list ends with "Cut short ...", even though a repeat is still guaranteed further on.

## Squares in base ten: 1, or one cycle

With squares, every positive starting number ends in one of two places. [Happy numbers](wiki:Happy_number) reach 1, and 1 stays put because `1&sup2; = 1`; every other positive number falls into the cycle `4 &rarr; 16 &rarr; 37 &rarr; 58 &rarr; 89 &rarr; 145 &rarr; 42 &rarr; 20 &rarr; 4`. The 1127 run above ends in that cycle. In fact 0 and 1 are the only square fixed points in base ten at all: no number bigger than 1 maps to itself, even though plenty of them reach the fixed point 1.

## Cubes in base ten: five resting places, four cycles

Cubing the digits has the fixed points `1, 153, 370, 371, 407` among positive numbers (and 0, which stays 0). Their digits check out: `1&sup3; + 5&sup3; + 3&sup3; = 1 + 125 + 27 = 153`. But cubing does not always lead to one of those five points. Four cycles catch other numbers instead: `55 &rarr; 250 &rarr; 133 &rarr; 55`, `136 &harr; 244`, `160 &rarr; 217 &rarr; 352 &rarr; 160` and `919 &harr; 1459`. Every positive number ends at one of the five fixed points or in one of those four cycles; the shrinking argument above reduces every case to numbers below 10000, and there the only endings are these.

## The mod-3 invariant

The cubes split neatly by [modular arithmetic](wiki:Modular_arithmetic). For every digit `d`, `d&sup3;` and `d` leave the same remainder on division by 3, and a base-ten number leaves the same remainder as the sum of its digits. So one cubing step preserves the remainder mod 3: the whole run stays in its starting class. Among the fixed points, 153 is the only multiple of 3, 371 and 407 are the only ones that are 2 mod 3, and 1 and 370 are 1 mod 3; all four cycles are 1 mod 3 as well. That gives the full picture: every *positive* multiple of 3 settles on 153, every number that is 2 mod 3 settles on 371 or 407, and a number that is 1 mod 3 either settles on 1 or 370, or else orbits one of the four cycles for good. This residue is an [invariant](wiki:Invariant_(mathematics)) of the cubing run — it can predict the ending class before you compute a single step.

## Other bases

Changing the base changes the digits: in [positional notation](wiki:Positional_notation) beyond base ten, A stands for 10, B for 11 and so on up to Z for 35 in base 36. Square fixed points appear in many bases. In base 3, `12` is fixed because `1 + 2&sup2; = 5`, which is `12` in base 3; in base 5, `23` is fixed because `2&sup2; + 3&sup2; = 13` in decimal, which is `23` in base 5. In any odd base `2k &minus; 1` (with `k &ge; 2`), both `(k&minus;1)k` and `kk` written as two digits are fixed by squaring: their values are `2k&sup2; &minus; 2k + 1` and `2k&sup2;`, exactly the sums of the squares of their digits. With linked digits (the default here), stepping a digit past its top or bottom value carries into the digit on its left, just as in ordinary adding; ticking "Autonomous digits" lets each digit wrap on its own.

:::tip
Try 19 with squares (it is happy) and 136 with cubes (it cycles). Then set the power to 3 and make the starting number 68: see whether it settles on 371 or 407. Finally try base 3 with power 2 and make the starting number 12.
:::
