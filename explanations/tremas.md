---
game: Watch a square turn into a lacy triangle pattern as pieces are cut out of it, one step at a time. There is nothing to win or lose.
howToPlay: Drag the step slider, or press Next (or click the square) to cut the next pieces. At the last step Next starts again with new colours.
---

The [Sierpinski gasket](wiki:Sierpi%C5%84ski_triangle) is usually made by cutting out the middle triangle. Here the pieces cut out, called tremas, are squares instead, and the result is the same set. The removed pieces add up to the whole square, so the gasket itself has no area at all.

## Which squares go

After step `k` the square is a grid of `2<sup>k-1</sup>` by `2<sup>k-1</sup>` cells. The cells cut at that step are the cells `(i, j)` whose binary digits share exactly the last place: `i AND j = 1`. Step 1 is the whole square, step 2 removes one square, and step `k` removes `3<sup>k-2</sup>` squares. The page's counts 3, 9, 27 were checked on every step shown here. The last step is 9, where a trema is one pixel; what stays standing is every cell with `i AND j = 0`, which is `3<sup>8</sup> = 6561` pixels, the same cells the triangle way leaves.

## Adding up the areas

Let the square have area 1. Step 2 removes `1/4`, leaving an inverted L of area `3/4`. The later steps remove `3/4<sup>2</sup>, 9/8<sup>2</sup>, 27/16<sup>2</sup>, ...`, that is `3/16, 9/64, 27/256, ...`. They form a [geometric series](wiki:Geometric_series):

> `3/16 (1 + 3/4 + 9/16 + ...) = 3/16 &middot; 1/(1 &minus; 3/4) = 3/4`

That is exactly the area of the L, so everything is removed in the end. After step `k` the removed share is exactly `1 &minus; (3/4)<sup>k-1</sup>`; by step 9 about 10 percent is still standing. For triangles, at each round the number of triangles removed is multiplied by 3 and the area of each is divided by 4, so the removed area is `1/4 + 3/16 + 9/64 + ...`, which also sums to 1. The tests confirmed all of these on every step.

## Without a limit

Let `S` be the removed area. The first step removes `1/4`, and each of the three remaining pieces is a half-size copy of the whole, so in each of them the removed part is `S/4`. Hence `S = 1/4 + 3S/4`, and solving gives `S = 1`. The same argument works for squares and triangles. It quietly assumes the removed area `S` exists; it does, because the removed area only grows and never passes 1. The tests checked the self-similar step directly: the pieces cut at each step inside every remaining quarter are an exact half-size copy of the previous step's pieces.

About the applet: the page speaks of a slider, but the applet itself is clicked to move on a step, cycles through black on white, white on black and random colours when it wraps, and a pixel-sized square is its last step. Both ways to move are here. The colours are now fixed for each round instead of random. At pixel size the two ways agree on which pixels stay, while the triangle way leaves only the half of each pixel below its diagonal.

:::tip
Try this: step to 9 in black on white, then switch on the triangle way. Do the two pictures show the same pattern?
:::
