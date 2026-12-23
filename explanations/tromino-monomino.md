---
game: Cover the chessboard with pieces three squares long, so that only one square is left over. Which squares can be the one left?
howToPlay: Click a free square, then a free square two away in the same row or column, to lay a piece over them and the square between.
---

A straight [tromino](wiki:Tromino) covers three squares in a row. Twenty-one of them cover 63 of the 64 squares of a chessboard, leaving one square for a monomino. That square can only be c3, c6, f3 or f6. With L-shaped trominoes, by contrast, it could be anywhere.

## Golomb's three colours

Colour the squares along the diagonals in three colours, repeating (Show colours). However a straight tromino lies, it covers one square of each colour. The board has 21 of two colours and 22 of the third, so the monomino must sit on the third colour. Colour along the other diagonals too, or turn and reflect the board (a covering stays a covering): the monomino must be on the extra colour every way. Only the four squares c3, c6, f3, f6 pass. This proof is Solomon Golomb's.

## Roberts's generating function

Give square `(a, b)` (counting from 0) the term `x<sup>a</sup>y<sup>b</sup>`. The board is then `f(x, y) = (1 + x + &hellip; + x<sup>7</sup>)(1 + y + &hellip; + y<sup>7</sup>)`, and each tromino is a multiple of `1 + x + x&sup2;` or `1 + y + y&sup2;`. Both vanish at a [cube root of unity](wiki:Root_of_unity) `w`. Putting in `(w, w)` and `(w&sup2;, w)` leaves only the monomino's term, and gives `a + b &equiv; 1` and `2a + b &equiv; 0 (mod 3)`, so `a, b &equiv; 2 (mod 3)`.

## Other boards

The logic test tried every place for the monomino on boards 4, 5, 7, 8 and 10 squares wide. It found a covering exactly where the colours balance: c3, c6, f3, f6 on 8 &times; 8, and on 7 &times; 7 the nine squares with both coordinates 0, 3 or 6. When `NM` leaves remainder 2, two monominoes are needed. On 4 &times; 5 and 5 &times; 7 the colours still rule out most pairs, but they are not the whole story: a few pairs balance the colours and still cannot be completed, such as b4 and d4 on 4 &times; 5.

:::tip
Leave c3 free and cover the rest of an 8 &times; 8 board. Then try to leave a1 free instead: where do you get stuck?
:::
