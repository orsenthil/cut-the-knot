---
game: two striped towers, gold and red. Win by making each tower one single colour, standing on the peg where the other tower started.
howToPlay: click a peg to lift its top disk, then click another peg to drop it there. A disk can never go on a smaller one &mdash; but it may go on one exactly its own size.
---

This is the [Tower of Hanoi](wiki:Tower_of_Hanoi) with every disk twinned: two of each size, one gold and one red, dealt out as two striped towers. It was set for 8-to-12-year-olds at the 1988 French championship of mathematical games, and the one extra rule is that a disk may rest on another of exactly its own size. That sounds like a kindness. It is really what the puzzle is built on.

## Twinning the disks only doubles the work

Shifting an ordinary tower of `k` disks from one peg to another takes `2<sup>k</sup> &minus; 1` moves. Shift a doubled pile &mdash; two disks of each of `k` sizes &mdash; and each pair travels as a unit: move the `2(k&minus;1)` smaller disks aside, move the two big twins one after the other onto the same peg, bring the small ones back. So `T(k) = 2&middot;T(k&minus;1) + 2`, which gives

> `T(k) = 2<sup>k+1</sup> &minus; 2` &mdash; exactly twice the ordinary tower.

That is why the bottom disk is the expensive one. To move it at all, every smaller disk has to be piled up out of the way on a single other peg.

## Separating the colours is the easy half

If all you had to do was sort the colours, you could leave the two biggest disks exactly where they are: the gold giant already sits at the bottom of the left peg, so bring the golds to it and the reds to the other peg. With three sizes that takes only 10 moves. The puzzle asks for more &mdash; the towers must *trade pegs* &mdash; so both giants must move, each one paying the full `T` price above. Three sizes now costs 29 moves. Almost all of the difficulty is in that swap, not in the sorting.

## The shortest solution, and a published one that is a move too long

A [breadth-first search](wiki:Breadth-first_search) over every position this game can reach settles the question for small boards. The fewest possible moves are:

> `1 size: 3 &nbsp; 2: 10 &nbsp; 3: 29 &nbsp; 4: 67 &nbsp; 5: 147 &nbsp; 6: 310`

No tidy formula is known for them. The solution page cut-the-knot links to, contributed by a reader, derives a general formula and gives a 30-move answer for three sizes, ending with the honest question "Is that right?". This port's own test replays that sequence and confirms it: every move is legal and it does finish the puzzle. It is simply one move longer than it needs to be.

:::tip
Start with one size. Three moves, and you can feel the whole puzzle in them: the only way to swap two disks is to park one on the spare peg. Then try two sizes, and watch where the spare peg goes.
:::
