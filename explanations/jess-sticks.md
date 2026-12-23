---
game: You and the computer take turns taking sticks from one pile, and whoever must take the last stick loses.
howToPlay: Say who starts, how many sticks are in the pile and the most anyone may take, then press how many sticks to take.
---

This applet is a demo of Jess, an [expert system](wiki:Expert_system) shell: the game is played by a handful of if-then rules over facts, and the computer's move is one of those rules. The game itself is an old one &mdash; one pile of sticks, take a few at a time, and the player forced to take the last stick loses.

## The last stick loses

This is a [mis&egrave;re game](wiki:Misère_game): the usual rule of Nim is turned around, and the player who takes the last object loses. Equivalently, the player who cannot move wins. So a pile of exactly one stick is a loss for whoever is to move, because they must take it. The logic test solves the game from this definition alone and confirms that the applet's rule (*You must take the last stick!*) is exactly mis&egrave;re play. The cut-the-knot article calls the applet a restricted version of Scoring Mis&egrave;re &mdash; restricted because there is only one pile.

## The safe piles

Write `n` for the sticks left and `m` for the largest take. The piles that lose for the player to move are exactly the ones with

> `n &equiv; 1 (mod m + 1)`

that is, `1, m+2, 2m+3, ...`. Whatever you take from such a pile, the next player can put it back to `1 (mod m+1)`, and a pile of one has no escape. From any other pile you can always reach such a pile: if `n mod (m+1)` is `r &ge; 2`, take `r-1`; if `r` is `0`, take `m`. This is the shape of a [subtraction game](wiki:Subtraction_game), and the logic test checks it by solving the game for every `m` from 1 to 10 and every pile up to 100.

## What the computer does

The computer's rule is one line: `move = (n + m) mod (m + 1)`, which is the same as `(n - 1) mod (m + 1)`. When that is not 0, taking that many leaves `1 (mod m+1)`: a lost pile for you. When it is 0, the computer is already in a lost position and takes 1. That last part is a quirk worth knowing: the Jess program says `(mod (random) m) + 1`, but Jess's `mod` cuts both numbers to integers, and `random` is below 1, so the "random" take is always 1. The test transcribes Jess's `mod` and `selectMove` independently and gets the same move for piles 2 to 200 and every maximum from 1 to 10.

## Rules all the way down

Nothing in the game is hard-wired in Java: the bridge only draws buttons. The Jess program holds facts &mdash; `(phase ...)`, `(pile-size 6)`, `(player-move h)`, `(human-takes 2)`, `(max-take 5)` &mdash; and rules that match them: if the phase is `select-pile-size`, ask for the size; if a take is valid, subtract it and hand the turn over. The [Rete](wiki:Rete_algorithm) network keeps track of which rules match which facts, so a new fact only rechecks the rules it can touch. That is why the same handful of rules can run a game and answer a question.

## What differs from the applet

Same pile sizes (6 to 39), same largest take (1 to `min(10, pile)`), same computer move, same messages. Here the pile is drawn as sticks, which the applet never did &mdash; its pile buttons only asked for the starting size, and those two rows of numbered buttons are a drop-down here. One change in the play: the applet's take buttons offered every number up to the maximum even when the pile held no more than that. The Jess rule that accepts a take refuses one that would clear the pile, and nothing asks again, so the applet could wait forever. Here a take is limited to what leaves at least one stick. The program's own comment claims the interface precludes invalid answers; that is true of the pile size and the maximum, but not of the takes.

:::tip
Try a pile of 6 with a largest take of 5. You can win in one move. Then let the computer go first from the same pile.
:::
