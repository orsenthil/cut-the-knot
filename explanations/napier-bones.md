---
game: "Napier's bones are little sticks with a multiplication table on each. Put the sticks for the digits of a number side by side and a whole multiplication becomes a matter of adding along slanted lines."
howToPlay: Type a number and choose its base. Press a number on the left to pick the row you want to multiply by. The page adds along the slanted lines and gives the answer.
---

John Napier published his "rods" in 1617. Each rod is the multiplication table of one digit, and the trick is to keep every product in two parts, so that adding along diagonals does the carrying-over for you.

## Why the diagonals work

The product of a digit d and a multiplier k is a number up to two digits long: tens t and units u, so `d × k = t · B + u` in base B. Write t above the diagonal and u below it. When you put two bones side by side, the units of the left bone's cell sit on the same slanted line as the tens of the right bone's cell: they are exactly the two parts that have the same place value. Adding along each slanted line therefore adds the right things together: this is long multiplication with every step of the carrying left until the end. Reading from the right, the first line gives the units, the next the next place, and so on. When a line adds up to B or more, carry the extra into the next place. For 187 × 3, the lines give 1, 4 + 2 = 6, 3 + 2 = 5 and 0, so the answer is 561.

## It works in every base

Nothing here needs base 10. The page lets you choose any base from 3 to 20, with digits above 9 written as letters A, B, C, … The test multiplied every number of up to 3 digits in each base (about 625,000 multiplications, with every multiplier) the Napier way and always got the true product, and also did the same for random numbers of up to 12 digits. A diagonal can add up to at most 2(B − 1), so the carry is always 0 or 1.

## Napier and the binary system

The page remarks that Napier also found the binary system. The smallest base offered here is 3 because base 2 has only one non-zero digit: its bones would be nothing but "1", and multiplication by 1 is trivial.

:::tip
Try base 5 with the number 4321, and multiplier 3. Do the carries come more often than in base 10? Then try base 16 with the number BEEF.
:::
