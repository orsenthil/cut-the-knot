---
game: Slide the top piece of a grey rectangle into the square outline above it.
howToPlay: Drag the purple dot one square right and one square up, or focus it and use the arrow keys. Change the size with &minus; and +.
---

Slide the top piece one cell right and one cell up and it seems to turn a 9&nbsp;&times;&nbsp;11 rectangle into a 10&nbsp;&times;&nbsp;10 square: 99 squares into 100. Moving a piece cannot change its [area](wiki:Area), so this is a cousin of the [missing square puzzle](wiki:Missing_square_puzzle). The picture has a tiny cheat in it.

## The staircase steps are too short

The rectangle is *n*&nbsp;&minus;&nbsp;1 cells tall, but the staircase climbs it in *n* steps, each only `(n&minus;1)/n` of a cell high. To mesh the stairs you move the top piece up by one step, `(n&minus;1)/n`, yet the square's top edge is a full cell higher. An honest piece would leave a gap `1/n` of a cell tall all along its top.

## Where the extra square comes from

That edge is silently raised the top of the piece by `floor(s/n)` whole pixels, where *s* is the cell width in pixels, and switches the stretch off once you lift the piece two thirds of a cell. The ideal strip is *n* cells long and `1/n` tall:

> `n &times; 1/n = 1` whole square.

A pixel version can only round: at size 25 the cell is 9 pixels wide, so `floor(9/25) = 0` and no strip is drawn, although the algebra still says one square. Press **Show the hidden sliver** before you lift the piece to see the hidden stretch.

## What the picture really proves

The areas are honest even though the motion is not. Split the rectangle into its first column and the rest, and split the square into its top row and the rest. By the [distributive law](wiki:Distributive_property):

> `(n&minus;1)(n+1) = (n&minus;1) + (n&minus;1)n`
> `n &times; n = n + n(n&minus;1)`

The two big rectangles are the same; what remains is a row of *n* cells against a column of *n*&nbsp;&minus;&nbsp;1. That is the [difference of two squares](wiki:Difference_of_two_squares):

> `(n&minus;1)(n+1) = n&sup2; &minus; 1`

So 4&nbsp;&times;&nbsp;6&nbsp;=&nbsp;24 and 5&nbsp;&times;&nbsp;5&nbsp;=&nbsp;25 at size 5, 6&nbsp;&times;&nbsp;8&nbsp;=&nbsp;48 and 7&nbsp;&times;&nbsp;7&nbsp;=&nbsp;49 at size 7, and our 99 and 100. The drawing suggests the idea; only a [proof](wiki:Mathematical_proof) settles it. As the old joke goes, once 99&nbsp;=&nbsp;100 is allowed, anything follows.

:::tip
Try size 5 first: the steps are big, so the sliver and the gap are easy to spot. Then try size 25 and see what happens to the pixel strip.
:::
