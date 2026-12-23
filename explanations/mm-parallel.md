---
game: "This is a drawing, not a game: the green line through the two crossings always keeps the direction of AB."
howToPlay: Drag the dots A to F, or focus one and press the arrow keys. Tick either box to change the drawing, then press Reset diagram.
---

Move E and F anywhere along the two side lines, then drag a corner of the four-sided shape. Two intersections jump around, yet the line through them keeps pointing the same way. Here is why that cannot fail.

## The two crossings

Put a rectangle at `A=(0,0), B=(1,0), C=(1,1), D=(0,1)`, take `E=(0,e)` on AD and `F=(1,f)` on BC. A short calculation with two straight lines gives `H = BE∩DF = ((e-1)/(e+f-1), ef/(e+f-1))` and `K = AF∩CE = (e/(e+f-1), ef/(e+f-1))`. Both crossings have the *same* height `ef/(e+f-1)`, so HK is horizontal, just like `AB`. This is what the applet shows in green.

## Why a parallelogram is enough

A [parallelogram](wiki:Parallelogram) is a rectangle that has been slid sideways: `A`, `A+u`, `A+u+v`, `A+v`. Such an [affine transformation](wiki:Affine_transformation) carries lines to lines and keeps parallel lines parallel, so the rectangle calculation still applies. The logic test confirms this on every rectangle in a grid with E and F at seven places each, and on thousands of random parallelograms: the largest departure from parallel is at rounding error, not a counterexample.

## The theorem underneath

Take the three points `A, E, D` on one line and `C, F, B` on another. [Pappus' theorem](wiki:Pappus%27s_hexagon_theorem) says that `K = AF∩CE`, `H = BE∩DF` and `X = AB∩CD` are [collinear](wiki:Collinearity). If AB and CD are parallel, X sits at infinity in the direction of AB, so HK is parallel to them. If they meet at a finite point, that point lies on HK: this is the page's more general claim, checked on thousands of random quadrilaterals. The page notes that this small theorem helps prove the [minimax theorem](wiki:Minimax_theorem) for two-player games.

## The applet's two quirks

*Show names* is off at the start and *Keep ABCD parallelogram* is on; dragging a corner in that mode moves the opposite one to match. If you switch Keep on while the shape is not a parallelogram, the applet restores its starting picture. Its starting E and F lie just beyond D and C, on the *extensions* of the sides, rather than between the corners; the theorem still holds because it uses whole lines. When two of the crossing lines are parallel, H or K does not exist and the green line falls back to a parallel through K (or to the line from K to AB∩CD), exactly as the original does.

:::tip
Turn Keep off, drag a corner into a skewed shape, and watch the green line swing around to pass through the meeting point of AB and CD.
:::
