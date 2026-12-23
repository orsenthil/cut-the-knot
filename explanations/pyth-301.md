---
game: Move the three corners of a right triangle and watch coloured pieces of the two smaller squares slide into the biggest square; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). Tick Names or Arrows to see more, and press Reset for the first triangle.
---

The surprise is that one picture holds all three squares at once: the pieces cut from two of them reappear inside the third, without any measuring. I fetched the live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Pyth301.shtml) on 28 November 2026. It still embeds this same Java applet and its only paragraph says this is a dynamic variant of the dissection diagram after proof 30, that it is not listed as a separate proof for historical reasons, and that the proof does not appear to be in Loomis' compendium. Those last two are historical statements; no computation can check them. The geometry of the diagram is checked here, and the page's wording, not the applet's own label, decides which proof this is.

## How this differs from Pyth 30

The separate *Pyth 30* applet draws Poo-sung Park's [Pythagorean theorem](wiki:Pythagorean_theorem) proof: four congruent right isosceles triangles turn around a right triangle, and the applet has an animated demo. This applet, Pyth 301, has no animation and no demo button. It is the still dissection diagram built from that arrangement: three draggable corners, two cuts, and pieces that slide. Its own `getAppletInfo()` string says `Proof #36`, a leftover copied from the Pyth36 applet; the page it lives on calls it the variant of proof 30, so that is what this port follows.

## Three squares, one right angle

Write the horizontal short side as `a`, the upright short side as `b` and the slanted side as `c`. Applet coordinates start at `a = 70` and `b = 150` on a 500 by 380 canvas. Each side carries a square. The point `M` is the middle of the `b`-square, and the two cuts run through `M`: one at right angles to the slanted side, one alongside it. The logic test checked on 400 small right triangles and 1,000 rotated and mirrored ones that

> `a² + b² = c²` &nbsp; (the largest error was under `1e-7`).

It also checked that all three squares grow away from the triangle, and that a triangle which is no longer right-angled does not satisfy the same identity.

## Why the pieces fit

The cuts split the `b`-square into four red and four yellow triangles. Eight matching triangles appear in the `c`-square together with a square of side `a`. The test compared a second transcription of the applet's construction with this port field by field over 5,800 positions, then sampled over 100,000 interior points: every point of the `b`-square belongs to exactly one source piece, and every point of the `c`-square belongs to exactly one moved piece. Each moved triangle is a pure translation of a source triangle, so no piece changes size or shape. This is a [dissection](wiki:Dissection_puzzle) proof: matching equal [areas](wiki:Area) give the same identity again without algebra.

## Faithful details and quirks

The Java handles keep A on a horizontal line, keep C on a vertical line and let B move freely; so do these. The applet has no settings beyond its background and foreground colours. Names and Arrows are presentation switches added here; they do not change the geometry. Two quirks stay. When the horizontal leg grows past the upright one, the cuts leave the `b`-square and the source pieces no longer tile it; the applet never swaps the legs. When a triangle gets very thin, its fixed `|determinant| &lt; 1` test turns the cut points into `NaN`, so the picture is hidden and the status line asks for a wider triangle. Exploration, not a win, marks the end of a play.

:::tip
Tick Arrows, then drag C across to the other side of B: watch which way each pair of triangles slides, and try to make the small square land in a corner.
:::
