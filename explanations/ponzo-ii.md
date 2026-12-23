---
game: Five red circles sit on one straight line, but the slanted shapes around them make them look as if they are not; there is nothing to win or lose.
howToPlay: Drag a coloured dot, or focus it and press the arrow keys (Shift for bigger steps). Move the sliders to change the picture, then press Reset to start over.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PonzoII.shtml) still embeds this Java applet twice (checked November 2026). Its whole text is the claim that the circles "do not necessarily look aligned, although they always are", plus a reference to A. Seckel's book. No formula is printed, so the formula below comes from the bytecode. The applet has no draggable objects and no Reset; the two handles and the button here are additions for exploring, and they cannot change the alignment or the circle sizes.

## The claim: one shared line

`PonzoIICanvas.Draw()` computes the spacing from the canvas width `w` and the circle count `N`, then paints circle `i` at

> `R = round(w / (3N + 1))`
> `x0 = trunc((w − R(3N + 1)) / 2)`
> `centre = (x0 + R + 3iR, trunc(h / 2))`

The second coordinate never mentions `i` or any scrollbar: it is the same integer for every circle. The logic test read the method a second time from `javap -c -p` and compared both versions over all `7 × 96 × 41 × 9 = 247,968` settings of N, red ring, lean and thickness, and over 2,000 random canvas sizes. Every centre agreed, every radius agreed, and not one circle was off the line. The page's "always" is therefore true of the drawing code; whether the circles *look* aligned is a claim about perception, which no geometry test can settle.

## What makes them look out of line

Around the circles the applet draws V shapes. For each even `i` it makes two Vs, one above the row and one below, with their points leaning by the scrollbar `A`. Their arms reach three radii left and right, so the eye reads them as converging [perspective](wiki:Perspective_(graphical)) lines crossing the row. That is the depth clue behind the [Ponzo illusion](wiki:Ponzo_illusion): a context of slanted lines changes perceived position and size even when the objects on it are unchanged. Here the objects really are [collinear](wiki:Collinearity).

## Faithful quirks and reachable ranges

The four scrollbars are constructed as `(orientation, value, visible, minimum, maximum)` with `(0,5,1,3,10)`, `(0,10,10,5,110)`, `(0,10,10,0,50)` and `(0,2,2,1,11)`. AWT stops the value at maximum minus visible, so the reachable ranges are N 3–9, ring 5–100, lean 0–40 and thickness 1–9, opening at 5, 10, 10 and 2. The port keeps two odd details: when N is even the V loop runs to `N+1`, drawing one extra V to the right of the last circle; and at N = 7 or 9 the rounding makes `x0` negative, so the leftmost circle hangs slightly off the board. `DrawFatLine` thickens a line by copying it at offsets from `1−E` to `E−1`, which is not symmetric about the original. Those are arithmetic consequences, not mistakes in this port.

:::tip
Try putting the lean at 0 and the thickness at 1: the V shapes become thin upright chevrons. Do the circles look aligned now? Then drag the green handle to make the pale centres vanish and compare the red circles again.
:::
