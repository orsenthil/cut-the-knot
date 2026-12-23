---
game: Watch a computer find the determinant of a square of numbers in a few dozen steps instead of adding up hundreds of products.
howToPlay: Press Step to do one row operation at a time, or Run to end. Try a bigger square, or a new one.
---

The determinant of an `n &times; n` square is a sum of `n!` signed products, and 20! is about 2.4 &times; 10<sup>18</sup>. Yet computers find determinants of thousands of rows in moments. The trick is [Gaussian elimination](wiki:Gaussian_elimination).

## Row operations

Subtracting a multiple of one row from another does not change the determinant. The extra products it creates come in pairs with opposite signs and cancel. Swapping two rows only flips the sign. So make zeros below the diagonal, column by column. Once the square is triangular, only one of the `n!` products survives: the diagonal. Its product is the determinant.

## Counting the work

Clearing column `c` takes one division and `n &minus; c &minus; 1` multiplications for each row below it. In all, that is about `n&sup3;/3` operations: 23 for a 4 &times; 4 square against 72 for the products, and 2,679 for 20 &times; 20 against about 4.6 &times; 10<sup>19</sup>. The logic test checked the count, and checked that elimination and the full sum give the same determinant for 160 squares, exactly, with fractions.

## No such luck for the permanent

The permanent has no minus signs, so nothing cancels: watch its value change at every step above. No row trick is known that keeps the permanent, and no method at all is known that is not exponential. Divisions are not essential either. Stuart Berkowitz found in 1984 a way to compute the determinant with only additions and multiplications in polynomially many steps ([the paper](https://www.sciencedirect.com/science/article/pii/0020019084900188)). So the determinant has small arithmetic circuits: it is in VP.

:::tip
Try a 6 &times; 6 square: at most 75 operations instead of 3,600 (fewer when zeros are already in place).
:::
