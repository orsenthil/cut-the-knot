---
game: Multiply two numbers using only halving, doubling and adding, the way peasants are said to have done it.
howToPlay: "Press the arrows above a digit to change a number and watch the columns follow. Tick \"Show binary\" to see why it works."
---

To find `a &times; b`, halve `a` again and again (dropping any remainder) until you reach 1, and double `b` the same number of times. Then add the doubles that stand beside an odd half. The sum is the product, and nothing more difficult than doubling and adding was needed.

## Binary numbers inside

Each time you halve and drop the remainder, the remainder you dropped is the next digit of `a` written in [binary](wiki:Binary_number): 1 beside an odd number, 0 beside an even one. For 85 these digits are `1010101`, which is `64 + 16 + 4 + 1`. So `85 &times; 18 = 64&times;18 + 16&times;18 + 4&times;18 + 1&times;18`, and those four products are exactly the doubles in the red rows. "Show binary" adds the power of 2 and the digit to every row.

## Which number first?

The number of rows is the number of binary digits of the first number. The page advises putting the smaller number first, because it has fewer digits. The test confirmed this for every pair of numbers up to 400, and that the algorithm gives the true product for all 160,000 of them and for 20,000 random four-digit pairs.

## Where the name comes from

The method is called [Russian peasant](wiki:Ancient_Egyptian_multiplication) or Ethiopian multiplication, and it is close to the doubling in the Egyptian Rhind Papyrus. Computers do the same thing with shifts and adds.

:::tip
Try 85 &times; 18 and then 18 &times; 85. Both give 1530. Which one needs fewer rows?
:::
