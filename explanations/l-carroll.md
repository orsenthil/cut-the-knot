---
game: "Two counters write facts on Lewis Carroll's square: red means \"some exist\" and grey means \"none exist\"; a counter on a line means \"at least one of these two\"."
howToPlay: Pick a counter, then press a box or a line, or drag a counter onto the square. Press Interpret to read back what the square says, and Reset to clear it.
---

Lewis Carroll, the mathematician Charles Dodgson, published *The Game of Logic* in 1886. His square is a machine for turning what you know into every sentence it forces. Two counters and eight places are enough to write quite a lot.

## Four boxes, two questions

A [Lewis Carroll](wiki:Lewis_Carroll) bilateral diagram asks two yes-or-no questions about a thing at once: is it `x`? is it `y`? Four answers, so four boxes. `x` and `x'` split the rows, `y` and `y'` the columns, and every thing belongs in exactly one box. The lines between boxes are places too: a line touches the two boxes it separates.

## Red is some, grey is none

A red counter in a box says that some things are there &mdash; the old verse calls red *full*. A grey counter says that nothing is there &mdash; grey is *empty*. So one red counter in `x y` is three sentences at once: `Some x y exist`, `= Some x are y`, `= Some y are x`. One grey counter in each of the two boxes of the `x` row says `No x exist`: between them the row is empty.

## A counter on the line

A red counter may also sit on a line between two boxes, meaning that at least one of the two holds something. That is why a grey counter is never accepted on a line: "none of these two" is not a fact that one counter can state, and each box would need its own grey. When a red counter is on a line and one of its boxes receives a grey counter, the red slides into the other box, because now it has to be there. If both boxes are grey, the line contradicts them and the applet refuses the move.

## Keeping the square honest

Dropping a counter is not just copying it onto the square: the square is kept consistent as you write. A red counter dropped in a box removes any neighbouring line counter that it makes redundant, and a red counter dropped on a line between two occupied boxes is refused. The logic test checks all of this the long way: it transcribes the applet's own methods from the bytecode and compares them with the port on all `3<sup>8</sup> = 6561` possible squares with both counters in all 8 places &mdash; 104,976 drops &mdash; and it checks that every drop the applet accepts from a consistent square leaves it consistent. From an empty square the applet can reach exactly 338 different squares.

## Reading it back, and what it misses

Interpret reads the square as a list of sentences, in a fixed order. The reading is *sound*: over all 6561 squares, each of the 72,900 sentences it prints is true in every world the counters allow, checked by brute force over the 16 possible worlds. It is not *complete*: one red counter in `x y` already forces `Some x exist`, yet the applet prints only the two-attribute sentence. Under Carroll's reading of `All a are b` &mdash; some `a` exist and no `a` is not `b` &mdash; 1148 sentences are missed over the 338 reachable squares. And `All a are b` is printed only when `a b` is red and `a b'` is grey: Carroll's "All" carries existence, unlike the modern universal, which is why assuming it is called the [existential fallacy](wiki:Existential_fallacy) when the subject is not known to exist. The applet also printed its words run together (`Somex exist`); here they are spaced.

:::tip
Put a red counter on the line between `x y` and `x y'` and press Interpret: it says `Some x exist`. Now put a grey counter in `x y`: the line counter slides into `x y'`. Press Interpret again and see what changed.
:::
