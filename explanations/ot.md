---
game: "Merge shapes until one is left: a circle left means you win, a square left means the computer wins."
howToPlay: "Click two shapes: two alike make a square, two different make a circle. Then the computer picks two of its own."
---

Squares and circles merge, a pair at a time, until a single shape is left. It looks like a game of choices. It is not: the last shape is already settled by the first row. No original cut-the-knot page for this applet could be found, so this port follows the applet's own code and messages.

## The merge rule

Two shapes become one. Alike pairs make a square; a mixed pair makes a circle:

> `Square + Square = Square`
> `Circle + Circle = Square`
> `Square + Circle = Circle`

The second shape always disappears, so every move leaves one shape fewer.

## Count the circles

Watch the number of circles. Merging two circles removes both and adds a square: two circles fewer. Merging two squares adds no circle. Merging a circle with a square keeps exactly one circle. So the number of circles changes by 0 or by 2, and its [parity](wiki:Parity_(mathematics)) never changes.

When one shape is left it is a circle exactly when the row started with an odd number of circles, and a square otherwise.

## The winner is settled at the start

That parity is an [invariant](wiki:Invariant_(mathematics)): no click, yours or the computer's, can change it. An odd number of circles leaves a circle and you win; an even number leaves a square and the computer wins. The applet's message says &ldquo;I won!&rdquo; when the computer wins, because &ldquo;I&rdquo; is the applet.

## Why the computer's move cannot matter

If a square counts as 0 and a circle as 1, the merge rule is just addition mod 2: `0 + 0 = 0`, `1 + 1 = 0`, `0 + 1 = 1`. Addition is commutative and associative, so the final value is the sum of the starting values, however the pairs are chosen. Every shape starts as 0 or 1 with equal chance, which makes the game a fair coin toss that the players only watch.

:::tip
Try a row with an odd number of circles and click anything: a circle is always left, and you win.
:::
