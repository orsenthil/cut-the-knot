---
game: A straight line keeps replacing every piece with a zigzag pattern, growing into a wild fractal curve.
howToPlay: Pick a curve, then press Next stage or drag the Stage slider to grow it. Change the Turn slider to bend it a different way.
---

One short rule, followed again and again, turns a straight line into a curve too crinkly to measure with a ruler. Every stage is drawn to fit the same box, yet the curve inside keeps getting longer.

## Every piece is replaced in exactly the same way

Each curve here starts from a single step, written `F`. One stage rewrites the whole string at once: wherever an `F` stands it is replaced by the same pattern, for example `F-F++F-F` for the Koch curve. The symbols `+` and `&minus;` are turns, not sums: `+` turns the walking direction one way by the turn angle, and `&minus;` turns it back. This is an [L-system](wiki:L-system): a whole string rewritten by fixed rules, stage after stage, like a [fractal](wiki:Fractal) built by substitution. Because the replacement is the same everywhere, each stage is a row of shrunken copies of the pattern from the stage before.

## The Koch curve: finite box, infinite length

For the Koch curve each `F` becomes 4 steps, and those 4 steps together travel 3 steps forwards. So stage `n` is made of `4<sup>n</sup>` unit steps spanning `3<sup>n</sup>` units end to end. Measured against its own span the length multiplies by `4/3` at every stage: `1, 4/3, (4/3)<sup>2</sup>, (4/3)<sup>3</sup>, &hellip;` That grows without bound, so the limiting curve is infinitely long even though it sits inside a small triangle. Every stage is a single stroke that never crosses itself, and joining three of them tip to tail (with a turn of twice the turn angle at each corner) closes the outline into the [Koch snowflake](wiki:Koch_snowflake).

## Measuring a fractal with its similarity dimension

Suppose one step is replaced by `N` smaller copies, each shrunk by a factor `M`, meeting end to end without overlap. The dimension that fits is `D` with `N = M<sup>D</sup>`, that is `D = log(N) / log(M)` &mdash; the [similarity dimension](wiki:Fractal_dimension). It sits strictly between the dimension of a line (1) and of a surface (2) when the curve crinkles more and more. The Koch curve has `N = 4` and `M = 3`, so `D = log(4)/log(3) &asymp; 1.26`. The rational-dimension curve replaces one step by 8 spanning 4, giving exactly `D = log(8)/log(4) = 3/2`. The dragon curve uses 4 pieces spanning `2&radic;2`, giving `D = log(4)/log(2&radic;2) = 4/3`, and the two-piece fold uses 2 pieces spanning `&radic;2`, giving `D = log(2)/log(&radic;2) = 2`.

## When pieces overlap, counting steps misleads

The formula above needs the pieces to meet end to end without drawing over each other. The Sierpinski curve breaks that condition: its rule makes 5 pieces spanning 2, and `log(5)/log(2) &asymp; 2.32` would be larger than 2, which no curve in the plane can be. The reason is visible on the drawing: it retraces its own edges. At stage 3 it draws 125 steps, but only 40 of them are distinct edges; the counts of distinct edges run `4, 13, 40, 121, 364`, multiplying by about 3 each stage. That is the [Sierpinski gasket](wiki:Sierpinski_triangle), made of 3 half-size copies of itself, so its dimension is `log(3)/log(2) &asymp; 1.58` &mdash; not the 2.32 that counting steps suggests. The square fold curve retraces itself too. This is why the [Hausdorff dimension](wiki:Hausdorff_dimension) is defined from the picture itself, not from how the drawing happens to be walked.

:::tip
Grow the Koch curve to its last stage, then move the Turn slider away from 60&deg;: the 4 pieces stay, but their span changes and the curve starts to cross itself, and the dimension formula stops applying. Try 0&deg; for a straight line stretched longer at every stage.
:::
