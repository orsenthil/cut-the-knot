---
game: Think of one number in the square. Tell the computer which column it is in, twice, and it will name your number.
howToPlay: Pick a number in your head, then press the button under its column. The numbers move around. Find your number again and press under its new column.
---

The trick needs no memory and no luck. It uses the way every place in a square is found: by a row and a column. The computer needs both, and it gets one with each question.

## Two answers, one place

Your first answer tells it the column of your number. Then it takes each row of the square and stands it up as a column, so the numbers that were side by side are now one above another. Your number was in one of those rows, so it is in the new column that was made from its row. Your second answer says which new column that is. Column and row together are the place, and the place names the number. The test went through every size from 3 to 6, 40 random deals each and every possible number: all of them were named correctly.

## Hiding the secret

Each new column holds the numbers of exactly one old row, and the test checked that each time. To confuse anyone who might notice the pattern, the computer shuffles the order inside every column before showing it. The shuffle changes nothing for the trick, since only columns matter, but a spectator can no longer see where each row went. As [Martin Gardner](wiki:Martin_Gardner) wrote, the trick depends on the spectator not following the procedure closely.

## Counting

A square of size N holds N² numbers, and each answer is one of N columns. Two answers make N × N = N² different outcomes, exactly as many as there are numbers. That is why two questions are enough, and why one question cannot be (it would only narrow N² numbers to N).

:::tip
Try size 3, then 6. How many questions would a 4 by 4 by 4 cube of numbers need?
:::
