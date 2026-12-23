---
game: Two numbers are multiplied the old Egyptian way, by doubling and adding; there is nothing to win or lose.
howToPlay: Press a digit of either number to raise it, or select it and type a digit, and see which doublings are used to make the answer.
---

The ancient Egyptians multiplied by doubling. It works because every number is a sum of different powers of two, which is another way of saying it has a [binary](wiki:Binary_number) form.

## The table

Write `1` over one column and `b` over the other, and keep doubling both until the next power of two would pass `a`. That takes `⌊log₂ a⌋ + 1` rows. Then pick the powers that add up to `a`: take the largest power not above what is left, subtract it, and go on. For `85` that is `64 + 16 + 4 + 1`, and these are exactly the 1s in `85 = 1010101₂`. The test checked, for every `a` from 1 to 9999, that the chosen powers are the 1-bits of `a`.

## Why it adds up

If `a = 2<sup>i</sup> + 2<sup>j</sup> + …` then `a × b = 2<sup>i</sup>b + 2<sup>j</sup>b + …`, and the right-hand column holds exactly the numbers `2<sup>k</sup>b`. So adding the entries beside the chosen powers gives the product: `85 × 18 = 1152 + 288 + 72 + 18 = 1530`. The test confirmed it for every `a` up to 9999 with several `b`, and for every pair up to 400 by 400, and compared it with the Russian peasant method of halving and doubling.

The applet's digits: with <i>Autonomous digits</i> a digit goes up by one by itself (9 becomes 0); without it, pressing a digit raises the whole number by that digit's place value. The first number is never allowed to be 0.

:::tip
Try 64 × anything (one row used), then 63 × the same (six rows used). Which is quicker?
:::
