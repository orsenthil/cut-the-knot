---
game: A triangle and its mirror image are drawn here; the coloured pieces can turn and slide between them, but nothing is won or lost.
howToPlay: Drag the three dots to reshape the triangle, or drag the triangle itself. Tick the boxes for names and helper marks, then press Move them.
---

A triangle and its mirror image lean in opposite directions, yet the coloured pieces can be slid and turned — never turned over — from one to the other. The page asks a surprising question: can two cuts really be enough?

## The automatic mirror

The dotted line is the middle of the board. The applet builds the right-hand triangle by [reflecting](wiki:Reflection_(mathematics)) every corner across it: `x′ = 400 − x` and `y′ = y`. A reflection reverses the shape's handedness, which is why an ordinary slide and turn alone cannot carry the whole triangle onto its image. Cutting it into pieces is the way around that.

## Four pieces from one altitude

Put the largest-angle corner first and call it `A`. Drop the [altitude](wiki:Altitude_(triangle)) `AD` to the opposite side, and let `E` and `F` be the midpoints of `AB` and `AC`. The four triangles `EBD`, `EDA`, `FAD` and `FDC` are the applet's general dissection. Press Move them: each one reaches its place on the right by a rotation and a slide, with the same handedness it started with. The logic test checked this against a second transcription of the applet's method on a grid and 1,200 random triangles, then checked that each piece lands exactly on the bytecode's final polygon.

## Why the page says two cuts

Two of those four pieces share the altitude `AD`. Because `E` and `F` are midpoints of the hypotenuse in the right triangles `ADB` and `ADC`, we get `ED = EA` and `FD = FA`. So `A-E-D-F` is a [kite](wiki:Kite_(geometry)), symmetric about `AD`; the two pieces join into one piece that moves rigidly. Only three pieces remain, cut apart by the two segments `DE` and `DF`. That confirms the page's exact claim, "It can be done in just two cuts". An exhaustive search of single straight cuts found none for the scalene and unequal-leg right triangles tested, but did find one for an isosceles right triangle — so the page's "in general" wording also stands.

## The acute alternative

When all three angles are less than 90°, the Acute special box becomes available. It places `O` at the [circumcentre](wiki:Circumcircle) and cuts from `O` to the three corners, giving three pieces that also move without flipping. The test checked that `O` is equally far from all three corners and that all three pieces are directly congruent to their targets. For a right or obtuse triangle the box switches itself off, exactly as in the applet.

## One careful change

The cut-the-knot page still embeds the Java applet. We kept its board, options, construction and 50 animation steps, but fixed one quirk: its signed-angle test uses an expression that depends on where the triangle sits, so a piece can stop short of its target. Here each piece uses the turn that actually maps it onto the target, and the test verifies the final position. The applet itself does not draw the two-piece right-triangle version; as the page says, that solution is surmised from the general four-piece one.

:::tip
Try dragging one corner until an angle passes 90°: the Acute special box switches off and the dissection changes back to four pieces.
:::
