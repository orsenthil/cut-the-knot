---
game: Move the corners of a triangle with a circle inside it and watch how the extra points change; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys (Shift for bigger steps); you can also drag the whole triangle. Tick names, premises, statement or hint to show more, then press Reset for a fresh picture.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PerpIndiameter.shtml) still embeds the Java applet twice, at 500 by 450 pixels, so the opening triangle and all four checkboxes here follow that applet. It asks a small question with a surprising answer: after drawing the diameter of the [incircle](wiki:Incircle_and_excircles) perpendicular to `AC` and joining `B` to the far end of that diameter, are the lengths `AN` and `CL` equal? Drag any corner and the status line shows them staying level with each other.

## The picture the applet draws

Let `N` be the point where the incircle touches `AC`. The radius to `N` is at right angles to `AC`, so the diameter through `N` is perpendicular to `AC` too; its other end is `M`. The applet then draws `BM` and calls its crossing with `AC` point `L`. Tick *premises* to see the two right-angle marks at `N`, and *statement* to see matching crossbars on `AN` and `CL`. The logic test checked both marks on all 3,096 non-degenerate triangles of a 4-by-4 lattice, and `AN = CL` held with an error below `1e-9` board units scaled by the longest side.

## The tangent line and the hidden homothety

Tick *hint*. The line through `M` parallel to `AC` is a [tangent](wiki:Tangent) to the incircle at `M`; it meets `AB` at `E` and `BC` at `F`. Because `EF` is parallel to `AC`, triangles `ABC` and `EBF` are the same shape, scaled from `B` — a [homothety](wiki:Homothety). That scaling sends `M` to `L` and the incircle of `ABC` to the excircle of `ABC` opposite `B`. So `L` and `N` are the two touch points on `AC`, one for each circle. Equal tangents from one point then give `AY = AL`, `AX = AN`, `CW = CL`, `CN = CZ` and `XY = ZW`, and adding them gives `CL + CN = AL + AN`.

There is a slip in the page's written solution: after defining `E` and `F` on the tangent at `M`, it calls them the incircle's touch points on `AB` and `BC`. They are not. The applet names those touch points `X` and `Z`, and the equalities above are true for `X` and `Z`. On the opening triangle `E` is about 21 units from `X` and `F` about 24 units from `Z`; the test pins that difference and uses the applet's labels.

## The exact side-length formulas

Write `a = BC`, `b = CA`, `c = AB` and `p = (a+b+c)/2`. The page claims `CN = p-c = AL`, `AN = p-a = CL` and `LN = |a-c|`. An independent construction from these side lengths confirmed all three on every non-degenerate lattice triangle and on thousands of random ones, including pictures with `a &gt; c` and with `a &lt; c`. The last identity makes the answer to the original question immediate: both lengths are `p-a`. Very thin triangles can lose a few decimal digits in floating point, but no counterexample appeared.

Two small changes serve the web page: handles are kept inside the drawing area (the Java canvas let them be dragged off-screen) and Reset is added, keeping the four checkbox states. The drawing uses SVG and the site's colours, and the core keeps the applet's pixel-scale parallel cut-off, so a nearly parallel `BM` still yields no point `L` in the drawing.

:::tip
Drag `B` close to the circle until `a` and `c` are nearly equal, then watch `L` and `N` meet and `LN` shrink to nothing.
:::
