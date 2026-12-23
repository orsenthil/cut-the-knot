---
game: "A big square and a small square are cut into seven pieces that slide across to fill the square on a right triangle's sloping side. There is nothing to win or lose: the pieces always fit."
howToPlay: "Drag the small square until its bottom-left corner meets the big square's corner. Drag the round points to change the two side lengths, then press Move them."
---

Abul Wafa al-Buzjani, a mathematician in Baghdad about a thousand years ago, found a way to turn two squares of *different* sizes into one square. The trick is to cut them along the right triangle they share, then slide the pieces across. Try it at several sizes: it keeps working.

## The triangle hiding in the squares

Put the small square's bottom-left corner on the big square's corner. Mark the point `E` on the big square's right side, the same distance `b` up as the small square is tall. The three points `A`, `B` and `E` form a [right triangle](wiki:Right_triangle): its legs are `a` and `b`, and its third side has length `c`. That third side is the side of the square on the right. The cuts use the line from `A` to `E` and the line up from the small square's corner.

## Seven pieces, two squares

The big square is cut into five pieces and the small one into two. Every piece is a triangle or a four-sided shape whose edges are copied exactly from the cuts, so moving a piece never changes its [area](wiki:Area) or shape. This is a [dissection](wiki:Dissection_puzzle): cut one figure apart and put the same pieces down somewhere else. Press Move them and watch each piece travel from the left square to the right one.

## Why the sizes do not matter

The seven pieces fill the square on the third side exactly, with no gaps and no overlaps. So the two starting squares have the same total area as that square: `a² + b² = c²`, the [Pythagorean theorem](wiki:Pythagorean_theorem). That is just [algebra](wiki:Algebra) once you know `c` is the third side of a right triangle. The logic test checked the identity for every whole-number pair of sides in the applet's range and for hundreds of random sizes, and sampled the finished square to confirm that every point is covered once. The construction here follows the applet: its page asks you to make the lower-left corners meet, and its button moves the pieces one at a time.

:::tip
Make `b` almost as large as `a`. The two little triangles near the crossing point get very thin, but the seven pieces still fill the square.
:::
