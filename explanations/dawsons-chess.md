---
game: knock down the last skittle in the ring and you win.
howToPlay: click any standing skittle. It falls, and so does the skittle on each side of it. Then the computer takes a turn, and you keep going until the ring is empty.
---

Knocking over skittles looks like nothing much, and the whole theory of two-player games with no hidden information and no draws is hiding inside it. This one is the standard example of that theory, and of the one embarrassing thing the theory still cannot explain.

## From pawns to skittles

[T. R. Dawson](wiki:Thomas_Rayner_Dawson), a chess-problem composer, invented this in the 1930s as a game of pawns: a board three squares deep and `n` wide, a row of white pawns along one edge facing a row of black along the other, pawns moving straight forward and capturing diagonally, and capturing compulsory. Work through the forced exchanges and a file where the pawns meet is used up along with the files on either side of it, and the rest of the board is untouched. That is exactly the skittle rule, so the pawns can be thrown away and only the ring of files kept.

## A move cuts the ring into arcs

A fallen skittle never gets back up, and knocking over an empty place does nothing. So the first move turns the ring into an arc, and every move after that cuts an arc into two shorter ones. The pieces can never join back up, and a move inside one of them cannot touch any other. The position is therefore a *sum* of small independent games, which is the shape the theory needs. Watch the status line: it tells you which arcs you are holding.

## Nim-values, added with XOR

The [Sprague&ndash;Grundy theorem](wiki:Sprague–Grundy_theorem) says every such game behaves like a heap in [Nim](wiki:Nim) of some size, its *nim-value*. An empty arc is worth `0`, and any other arc is worth the [mex](wiki:Mex_(mathematics)) &mdash; the smallest whole number not there &mdash; of the values its moves lead to. Building that up by hand from `0` gives the nim-values of an arc of `n` skittles:

> `n&nbsp;&nbsp;:&nbsp;0&nbsp;1&nbsp;2&nbsp;3&nbsp;4&nbsp;5&nbsp;6&nbsp;7&nbsp;8&nbsp;9&nbsp;10&nbsp;11&nbsp;12&nbsp;13&nbsp;14&nbsp;15&nbsp;16&nbsp;17`
> `G&nbsp;&nbsp;:&nbsp;0&nbsp;1&nbsp;1&nbsp;2&nbsp;0&nbsp;3&nbsp;1&nbsp;1&nbsp;0&nbsp;3&nbsp;&nbsp;3&nbsp;&nbsp;2&nbsp;&nbsp;2&nbsp;&nbsp;4&nbsp;&nbsp;0&nbsp;&nbsp;5&nbsp;&nbsp;2&nbsp;&nbsp;2`

The payoff is that a sum of arcs is worth the `XOR` of their values &mdash; add them in binary and throw the carries away. And the rule is the Nim rule:

> Whoever has to move when the XOR is `0` loses.

An arc of 4 is worth `0`, so arcs of `4 + 4` is a position you want to hand your opponent; arcs of `5 + 9` is worth `3 XOR 3 = 0` and just as deadly. That is the whole of the computer's strategy, and the only reason it ever loses is that from a `0` position there is no good move and it plays at random.

## The sequence that nearly repeats

Octal games like this one almost always end up with a periodic nim-sequence, and this is the famous case. Dawson's values repeat with period **34** &mdash; but only from `n = 52` onwards, and exactly five earlier values break the pattern, at `n = 14, 16, 31, 34` and `51`. Nobody knows a reason for the 34, for where the periodicity starts, or for why those five misbehave; they were found by computing the table, and that is still the only way to know. For the record, no arc is ever worth more than `9`.

:::tip
Try this: tick *Full circle*, set 18 skittles, and press *Computer moves* so it has to go first. An unbroken ring of 18 is a losing position for whoever has to move, so from there a careful game is always a win for you &mdash; and if you move first instead, nothing can save it.
:::
