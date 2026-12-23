---
whatItShows: The odd numbers 1, 3, 5, ... always add up to a square. Drag the corner and watch it happen.
howToPlay: Drag on the dots to choose a corner. The red block, the gold dot and the blue L show the odd number; the ring moves with the arrow keys too.
---

The applet's page says only `1 + 3 + ... + (2N-1) = N&sup2;` and "drag the mouse in the applet area". Here is what the picture shows, and why it is true. (The applet is fixed at 8 by 8; the Size slider shows the same picture for any N from 1 to 12.)

## Layers of odd size

Give each dot of the N by N square its layer `k = max(i, j)`. Layer 0 is the single corner dot, layer 1 the L around it, layer 2 the next L, and so on. Layer k holds k dots along each arm plus the corner dot, so `2k + 1` in all. The layers tile the square, which is exactly the page's claim:

> `1 + 3 + 5 + ... + (2N-1) = N&sup2;`

This is the one claim the page makes, and the logic test checks it exhaustively for N up to 4000, with the tiling itself checked for N up to 120. Each layer is an [odd number](wiki:Parity_(mathematics)) of dots, and together they make a [square number](wiki:Square_number).

## Why the highlighted L is odd

Pressing at a cell picks `k = min(i, j)`. The red block is the k by k square of dots with i &lt; k and j &lt; k, so it has `k&sup2;` dots. The gold corner dot and the blue L together are exactly layer k, with `2k + 1` dots - always odd. The three parts fill the (k+1) by (k+1) square:

> `k&sup2; + (2k + 1) = (k+1)&sup2;`

Dragging out from the corner walks the odd numbers 1, 3, 5, ... up to 2N-1, and the white space left over is N&sup2; minus that square.

## Every other layer

With the mouse up, the special colour marks layers 0, 2, 4, ... For N = 2m their sizes are 1, 5, ..., 4m-3, adding to `m(2m-1)`; for N = 2m+1 they add to `(m+1)(2m+1)`. The test checks both formulas against the drawn picture.

The applet's info line calls itself "Triangular numbers". That is a leftover name from a sibling applet: the picture is about odd numbers, not triangular ones, so the port keeps the picture and drops the label.

:::tip
Try Size 3: the layers are 1, 3 and 5 dots, and 1 + 3 + 5 = 9 = 3&sup2;.
:::
