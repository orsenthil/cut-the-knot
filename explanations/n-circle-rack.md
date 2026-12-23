---
game: This is a picture of bottles packed in a rack, not a game with a winner; the surprising part is the height of the top row.
howToPlay: Drag a bottle in the bottom row, or focus it and use the arrow keys. Change the bottle count and the slider to see how the stack settles.
---

Bottles in a rack look like a simple pile, but the row at the top has a story of its own. The live cut-the-knot page still carries the old Java-applet notice, while the rules and claims below come from that page and from the applet's own bytecode. This port follows the applet's deterministic way of settling each bottle; it does not search for every physical arrangement.

## Two rows at a time

The page says that with [N bottles](wiki:Circle) at the bottom you must consider `2N-1` layers. The applet starts with `N` bottles, puts `N-1` in the hollows above them, then `N` again, and so on. Each new bottle is [tangent](wiki:Tangent) to the two below it: its centre is the upper point where the two radius-`2r` circles around those centres meet. Three equal touching bottle centres make an equilateral triangle, so every step up adds the same height, `r√3`. The logic test checked the layer count and the alternating row sizes for all 848 settings.

## The slider sets the radius

Let the walls be `d` apart. At slider value `0` the radius is `d/(2N)`: the bottom bottles exactly fill the floor. At `100` it is `d/(2(N+1))`: the gap is just wide enough for an `(N+1)`st bottle to almost fit. In between the applet interpolates linearly, and value `105` makes the bottles slightly smaller still. Sliding changes the radius and pushes the bottom bottles apart before the upper rows are rebuilt — that order matters, and the test reproduces it exactly.

## When the top is not level

The page claims the top row is usually horizontal, but may fail to be level when the bottles are small enough to almost fit an extra one at the bottom. It says the two very top bottles are still horizontal (the "two-bottle conjecture") and that the bottles to their left and right are horizontal too, giving at most three levels. Nathan Bowler is credited with the necessary and sufficient condition and these proofs. Our test walked every interior bottom bottle through 21 positions for every N and every fifth slider value: nearly all tops were level, and in every tilted case exactly two adjacent bottles were highest, in two or three level groups; tilting only appeared from about 75% upward. That confirms the observable claims, not Bowler's general theorem.

One quirk of the original is kept: the whole row computation sits inside a silent `catch (Exception)`, so if a tangent cannot be found the applet stops drawing higher rows instead of reporting an error. The port draws the rows it managed to compute. The logic test compares every circle with a second transcription of the bytecode and with vectors produced by the original class files.

:::tip
Try N = 6 with the slider near 90 and nudge a middle bottom bottle: can you split the top row into two shelves with exactly two bottles on the higher one?
:::
