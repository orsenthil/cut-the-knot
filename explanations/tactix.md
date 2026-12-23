---
game: you and the computer take turns removing chips from a 4 by 4 board. In standard (misère) TacTix, whoever takes the last chip loses; in normal play, whoever takes the last chip wins.
howToPlay: click or drag across one or more neighbouring chips in a single row or column, then press Remove.
---

TacTix was invented by [Piet Hein](wiki:Piet_Hein_(scientist)) in the late 1940s as a two-dimensional cousin of [Nim](wiki:Nim), and was popularized by [Martin Gardner](wiki:Martin_Gardner). Unlike plain Nim, chips removed from a row also break up columns, so the rows and columns are tangled together.

## Normal play is solved by symmetry

If the player who takes the last chip wins (normal play), the game has a remarkably simple winning strategy using [central symmetry](wiki:Point_reflection) (a 180° turn around the centre of the board).

On an even board like 4 by 4, no row or column passes through the centre, so any line of chips is completely separate from its 180° mirror image. The second player simply mirrors every move the first player makes, and is guaranteed to take the very last chip. On an odd board like 3 by 3, the first player takes the single centre chip first — after that, no contiguous move can cross the empty centre, so the first player mirrors every reply and wins.

## Misère play breaks symmetry, yet second still wins

That is why Piet Hein made TacTix a [misère](wiki:Mis%C3%A8re) game, where taking the last chip loses. Mirroring no longer works: if you copy your opponent until only two opposite chips are left, your opponent takes one and forces you to take the last.

Surprisingly, on a 4 by 4 board the second player *still* has a winning strategy in misère play, though it takes careful play instead of blind mirroring. Checking every square board up to 4 by 4 shows the full pattern:

> Normal play: 1×1 first, 2×2 second, 3×3 first, 4×4 second.
> Misère play: 1×1 second, 2×2 second, 3×3 first, 4×4 second.

## How the computer plays

This computer player is an original implementation written for this page. Because a 4 by 4 board has only `2<sup>16</sup> = 65,536` possible subsets of chips, and every move leaves strictly fewer chips, the solver uses [backward induction](wiki:Backward_induction) in a single pass from 0 chips up to 16 to classify every board as a winning (N) or losing (P) position in a few milliseconds. On Expert, the computer always moves to a losing position for you whenever one exists.

:::tip
Try switching "You go" to Second against Expert in Misère play: you start in a winning position, so with careful play you can beat a perfect opponent.
:::
