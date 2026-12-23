---
game: Make a row of numbers where every three neighbours add up to more than zero, but all the numbers together add up to less than zero.
howToPlay: Press the little arrows over and under a number to make it bigger or smaller. Try rows of different lengths and see which ones can be done.
---

If every three neighbours add up to a positive number, it feels as if the whole row must be positive. It is, but only sometimes: the length of the row decides.

## When the length is a multiple of 3

Whether `N` is a multiple of 3 is a question about [remainders](wiki:Modular_arithmetic). Cut a row of `N = 3m` numbers into `m` blocks of three, one after another. Each block is positive, so the total is positive. The answer is a plain *no*. The test agrees: a search over every row of small whole numbers found none for lengths 6 and 9, and found rows for lengths 4, 5 and 7.

## When one or two numbers are left over

Let the row repeat `a, b, c` with `a + b + c = 1`. Every three neighbours then add up to 1. For `N = 3k + 1` the row ends with one more `a`, so the total is `k + a`, and `a = -k - 1` (with `b = k`, `c = 2`) makes it `-1`. For `N = 3k + 2` it ends with `a, b`, so the total is `k + a + b`, and `(a, b, c) = (-k, -1, k + 2)` again gives `-1`. The page of the applet gives this construction and so does the button "Show me one"; the test checked it for every length from 4 to 60.

## Around a circle it is different

If the numbers sit on a circle, there are `N` triples and each number lies in exactly three of them. Adding all the triple sums gives `3 &times; total`, so the total is positive whenever every triple is. The line "in a row" is what leaves room for a negative total: the two ends are counted fewer times than the middle.

:::tip
Try length 7, then 8. Put a large negative number first and last, and large positive numbers in the middle.
:::
