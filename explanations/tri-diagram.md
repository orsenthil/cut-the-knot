---
game: Put red and gray counters on the big square and see what the small square proves.
howToPlay: Choose a colour, then press a square &mdash; or drag a counter onto it. Reset clears the board.
---

Lewis Carroll invented the trilateral diagram to settle [syllogisms](wiki:Syllogism): arguments with two premises that share a middle term. The surprising part is that the middle term can be removed by a purely mechanical rule &mdash; Carroll called it the &ldquo;collapse&rdquo; &mdash; leaving a conclusion about the other two terms alone.

## Two diagrams drawn in one square

The big board is a [Venn-style](wiki:Venn_diagram) square for two classes, `x` and `y`, drawn twice over: once for the middle class `m` (the small square in the centre) and once for its complement `m&prime;` (the ring outside it). So each board cell is one combination such as &ldquo;x and y and m&rdquo;.

Two kinds of squares carry the information. The **corner** squares say a combination is empty: two gray counters (one from each premise) in the corners of a pair means &ldquo;no such things exist&rdquo;. The dashed **fence** squares between the corners say a combination is inhabited: a single red counter there means &ldquo;some such things exist&rdquo;. Every placement is checked against these readings, so a red counter that would promise the same thing twice slides off the fence, and a superfluous red counter is removed &mdash; the status line explains both.

## Removing the middle letter

Each corner square of the big board is one cell of the small, plain bilateral board, split in two by `m` and `m&prime;`. To collapse the diagram, each corner is read on its own:

> Two gray counters pass one gray counter on. At least one red counter passes one red counter on. Anything else passes nothing.

That is just common sense about the two halves of a corner: if both halves are empty, the whole compartment is empty (gray); if either half is witnessed to be inhabited, the compartment is inhabited (red). All nine combinations of counters in all four corners give exactly these three rules.

## Euler&rsquo;s example, checked

The page&rsquo;s worked example is: *All x are m* and *No y are m*, so *No y are x*. On the board, the first premise is a red counter on the `x&ndash;m` fence with gray counters in the two `x` corners outside the middle square; the second is gray counters in the two `y` corners inside it. Collapsing gives a gray counter in the north-west corner and a red one in the north-east, and the small diagram reads `All x are y&prime;` together with `Some xy&prime; exist` &mdash; that is, no x is a y, so in particular no y is an x.

The collapsed conclusion can be read in two equivalent ways. Beside the red counter the small diagram reads `All x are y&prime;` together with `Some xy&prime; exist`; if the neighbouring squares are empty it instead writes `No xy exist`. Both say that no x is a y &mdash; the diagram simply chooses which wording to display, and never prints both at once.

:::tip
Press &ldquo;Show the example&rdquo;, then Reset and try the mirror argument: *All y are m* and *No x are m* should conclude *No x are y*. Or drag the gray counter itself and watch a red one slide along the fence.
:::
