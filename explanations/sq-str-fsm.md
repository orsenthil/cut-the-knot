---
game: Cut a square into pieces again and again, mark some of them, and see what shapes appear. There is nothing to win.
howToPlay: Change the numbers and options, or tap a small piece to give it a new corner order. Drag the corners to bend the frame.
---

A piece cut out of a figure is called a trema. Here the frame is split into 3, 4, 5 or 9 places, numbered from `0`, and every piece is split again. A piece is therefore named by a string of digits, its address. When an address ends in the trema string, the piece is drawn and left alone. What is never drawn is the fractal.

## Carpet and gasket

Split into 9, leave every corner order alone and take the trema `8`, the middle place: the drawn squares are exactly the holes of the [Sierpi&#324;ski carpet](wiki:Sierpiński_carpet). After `k` steps `8<sup>k</sup>` small squares are left, and the holes cover `1 &minus; (8/9)<sup>k</sup>` of the square. The page's claim holds; the test checks it cell by cell. Split into 4 and take the trema `2`, the top right place, and the leftover is a [Sierpi&#324;ski gasket](wiki:Sierpiński_triangle): the cell in column `x`, row `y` survives exactly when the binary digits of `x` and `y` never both have a 1 in the same position.

## A machine reads the address

Whether a piece is a trema depends only on its digits. A [finite-state machine](wiki:Finite-state_machine) that remembers how much of the trema it has just read can decide it, one digit at a time, and can count pieces without drawing any. Neither the corner orders nor the shape of the frame change the count. They only change *where* the pieces go.

Two tremas of the same length need not leave the same number. In the 4-split, avoiding `00` leaves `1, 4, 15, 57, 216, &hellip;` pieces, with `a<sub>k</sub> = 3a<sub>k&minus;1</sub> + 3a<sub>k&minus;2</sub>`. Avoiding `01` leaves `1, 4, 15, 56, 209, &hellip;`, with `b<sub>k</sub> = 4b<sub>k&minus;1</sub> &minus; b<sub>k&minus;2</sub>`. The string `00` can overlap itself and `01` cannot, so copies of `00` bunch up and spoil fewer addresses. On an untouched square the leftovers have [fractal dimension](wiki:Hausdorff_dimension) about `1.92` and `1.90`.

## Corner orders

Each place has its own [permutation](wiki:Permutation) of the corners. An arrow from `a` to `b` says that the point standing at corner `a` of that place becomes corner `b` of the new piece, and the next split counts from there. Tapping a piece steps through all `24` orders in the [Johnson&ndash;Trotter](wiki:Steinhaus–Johnson–Trotter_algorithm) order, where each differs from the one before by swapping two neighbouring digits. The test confirms this, including the step from the last order back to the first.

Eight of the orders are turns and flips of the square, so the pieces stay squares. The other sixteen tie a piece into a bow tie. Pieces may then overlap, and for that reason the page gives no area for them.

The original page says that tapping an arrow rotates the vertices of its loop. More exactly, if the loop acts as `c`, then one tap makes it act as `c&sup2;`, the next as `c&sup3;`, and so on, until it does nothing at all and then returns to `c`. The arrows keep showing the original loop: they only change colour places, or a lone swap arrow turns round, so they turn dashed here. One tap on a swap switches it off. The line under the picture of each place, `1234 &rarr; &hellip;`, always gives the order really in use. Tapping the piece afterwards forgets the arrow taps and moves on down the list.

## The square dragon

The original page shows a square dragon without saying how to make it. A search through the settings matched its picture: 4-split, trema `2`, last step only, with places `0, 1, 3` ordered `3412, 4123, 4123`. Each step makes three half-size copies of the one before, so there are `3<sup>k</sup>` pieces and the dimension is `log 3 / log 2 &asymp; 1.585`, the same as the gasket, in a very different shape.

Changes from the original applet: it opens with 0 steps (a bare frame) and goes back to 0 when the split changes, while this page opens at 4 and keeps your number. The applet tried to draw every step, up to billions of pieces; this page stops where the picture would take too long, and says so. The examples are new. In the small diagram of the 3-split, the corner numbers of places 1 and 2 are now put where the cutting really counts them.

:::tip
Load the carpet and tap one place again and again. Exactly `8` of the `24` orders leave the picture looking untouched. Which ones, and why?
:::
