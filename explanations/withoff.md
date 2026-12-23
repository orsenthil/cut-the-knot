---
game: Move the red queen left, down, or diagonally down-left &mdash; whoever puts it in the bottom-left corner wins.
howToPlay: Click or tap a square the queen can reach, or drag the round marker there and let go. With a keyboard, focus the marker, move it with the arrow keys, and press Enter.
---

The queen starts somewhere on the top row or the far-right column, and it may only travel left, down, or diagonally down-left. Number the columns and rows from 0, starting at the bottom-left corner, so every square is a pair such as `(4, 7)`. The player who reaches `(0, 0)` wins, and because both numbers only ever shrink, the game cannot go on forever and cannot be drawn: somebody gets there first.

## Safe squares leave the other player stuck

Call a square *safe* when the player who has just moved there is winning, with both players careful from then on. Start with `(0, 0)`, which is safe because the game has just ended there. Every square in the same row, column, or diagonal as a safe square is unsafe: the player to move there can step straight onto the safe square. The next square that shares no row, column, or diagonal with any safe square is itself safe, and so on. The first few pairs, with the smaller number written first, are:

> `(0, 0), (1, 2), (3, 5), (4, 7), (6, 10), (8, 13), (9, 15), &hellip;`

Each pair also appears with its numbers swapped, by symmetry across the main diagonal. Two facts make the whole game work: from a safe square, every legal move lands on an unsafe square; and from every unsafe square, some legal move lands on a safe square. So a player who always moves to a safe square keeps doing so, move after move, and eventually steps onto `(0, 0)`. The player to move on a safe square loses against careful play, no matter what they do.

A square's safety depends only on its two numbers, not on how big the board is above it: moves only ever shrink the numbers, so squares the queen could reach later are the same on a small board and a large one. It does depend on the starting square, though. On a 6 by 6 board the queen can start on the safe squares `(3, 5)` and `(5, 3)`, where the first player is lost against careful play. For board sizes 4 and 18, no starting square along the top row or the far-right column is safe, so the first player can always reach a safe square with the first move.

## Building the pairs without a board

Write the pairs in order, smaller number first, and call the two rows of numbers `A` and `B`. The rule for building them is purely numerical. Take `A`&sub1; = 1 (starting after the pair `(0, 0)`), then `B`&sub1; = 2. Each next `A` number is the smallest positive integer not used yet in either row, and its `B` number is `A` plus its position number:

> `n = 1, 2, 3, 4, 5, 6, &hellip;`
> `A = 1, 3, 4, 6, 8, 9, &hellip;`
> `B = 2, 5, 7, 10, 13, 15, &hellip;`

Taking the smallest unused positive integer is the [mex](wiki:Mex_(mathematics)) of the numbers used so far. Because `B`&subn; = `A`&subn; + `n`, no `B` number can collide with an earlier one, and the greedy choice of `A` numbers fills every gap they leave: each positive integer appears exactly once, in `A` or in `B`, never in both and never missing from both. Both rows are strictly increasing, which is why safe squares on the board spread out along two widening paths instead of falling on a straight line.

## The golden ratio hides inside them

There is a closed formula. Let `&phi; = (1 + &radic;5) / 2 &asymp; 1.618` be the [golden ratio](wiki:Golden_ratio). Then `A`&subn; is `n` times `&phi;` rounded down, and `B`&subn; is `n` times `&phi;&sup2;` rounded down:

> `A<sub>n</sub> = floor(n&phi;)` &nbsp;and&nbsp; `B<sub>n</sub> = floor(n&phi;&sup2;) = A<sub>n</sub> + n`, since `&phi;&sup2; = &phi; + 1`.

The two rows are [Beatty sequences](wiki:Beatty_sequence) for `&phi;` and `&phi;&sup2;`, whose reciprocals add to 1, and that is exactly why they share out the positive integers between them with no overlap and no gaps. A curiosity that comes from the same identity: `A`&subn; + `B`&subn; is itself an `A` number, namely `A` at position `B`&subn;. For example `8 + 13 = 21`, and the 13th `A` number is indeed 21.

## Two piles, and a computer that sometimes slips

Read the queen's numbers as the sizes of two piles. Moving left takes counters from the first pile, moving down takes them from the second, and moving diagonally takes the same number from both &mdash; which is why the same game also goes by the name [Wythoff's game](wiki:Wythoff%27s_game), a take-away cousin of [Nim](wiki:Nim). If both piles are the same size, the next player wins immediately by moving diagonally to `(0, 0)` &mdash; unless the queen is already there, when the game is over. Safe squares are exactly the pile pairs a careful player wants to leave behind.

When the computer can move to a safe square, it usually does. But about one reply in ten is a random move instead, even when a safe square &mdash; or the corner itself &mdash; was reachable. So the statements above hold only as statements about careful play: from an unsafe square, moving to a safe square wins against every possible reply, random or not, but from a safe starting square the first player is beaten only if the computer never slips, and here it sometimes does.

Winning moves are also not always unique. From `(2, 2)` the queen can move left to the safe square `(1, 2)`, down to the safe square `(2, 1)`, or diagonally straight to `(0, 0)` for an immediate win: one choice finishes at once, the others delay the same ending.

:::tip
Try tracing the safe squares on paper &mdash; `(0, 0)`, then `(1, 2)` and `(2, 1)`, then the next pair that shares no row, column, or diagonal with them &mdash; and check your list against the difference between the numbers: the pairs in order have differences 0, 1, 2, 3, 4, 5, &hellip;
:::
