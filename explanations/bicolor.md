---
game: Fill all sixteen squares with their numbers, from 0 in the top left to 15 in the bottom right.
howToPlay: Pick AND, OR, XOR or NOT, then drag a numbered square onto another one. With a keyboard, focus a square, press Enter to pick it, move with the arrow keys and press Enter again.
---

The page calls this the Binary Color Device. It uses the two values of [Boolean algebra](wiki:Boolean_algebra), 0 and 1, and shows how a whole number can stand for a list of them. The surprising part is that ordinary arithmetic on those lists is enough to build the whole grid, one square at a time.

## Sixteen squares, four bits

Four [bits](wiki:Bit) give 2&nbsp;&times;&nbsp;2&nbsp;&times;&nbsp;2&nbsp;&times;&nbsp;2 = 16 lists, so the numbers 0 to 15 are enough to name every square. Written as [binary](wiki:Binary_number), 13 is 1101 and 6 is 110. The page asks for the numbers written left to right, top to bottom: square 0 is the upper left, square 15 the lower right. The applet's own rectangles use exactly that order, and its finished test asks for square `i` to hold `i`.

## The three operations

[Bitwise operations](wiki:Bitwise_operation) compare matching bits. AND gives 1 only when both bits are 1, OR gives 1 when either is 1, and XOR gives 1 when the bits differ:

> `0&amp;0 = 0&nbsp; 0&amp;1 = 0&nbsp; 1&amp;0 = 0&nbsp; 1&amp;1 = 1`
> `0V0 = 0&nbsp; 0V1 = 1&nbsp; 1V0 = 1&nbsp; 1V1 = 1`
> `0^0 = 0&nbsp; 0^1 = 1&nbsp; 1^0 = 1&nbsp; 1^1 = 0`

The page's worked example is exact: `13 &amp; 6 = 1101 &amp; 0110 = 0100 = 4`. Dropping onto an empty square just copies the number, and NOT replaces `a` with `15 - a` (the page's `~` on four bits).

## The XOR trick

The page notes that a shimmering selection rectangle can be drawn by applying [XOR](wiki:Exclusive_or) twice: `a ^ b ^ b = a`. The logic test tries all 256 pairs of numbers from 0 to 15, and the identity holds every time. It holds bit by bit: `b ^ b` is 0 whatever `b` is, and XOR with 0 changes nothing.

## Where the puzzle starts

The applet picks one of three patterns at random: three single-bit numbers; three numbers made from one, two and three bits; or two numbers made from two bits each. Each new number is a sum of different powers of two, which is the same as combining their bits with OR. Try switching between operations on the same two squares: the four buttons give four different ways to fill the target, and the check in the logic test compares all 1,024 cases with the applet's own computation.

:::tip
Try XOR on a square and itself, then use NOT on the result: what number do you get back?
:::
