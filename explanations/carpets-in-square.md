---
game: A square holds one blue patch and three red patches. Slide the two points and see whether the blue area still matches the red area. There is nothing to win or lose.
howToPlay: Drag M down the left side or N along the bottom, or focus one and use the arrow keys (Shift for bigger steps). Tick “Show names” to label the points, and press Reset to go back to the start.
---

Slide M or N and the coloured patches change shape in every way you can imagine, but the blue area keeps matching the red area. Here is the exact claim and the short reason behind it.

## What the applet shows

This is one case of the Carpets Theorem. In a square ABCD, M sits on side AB and N on side BC. The four lines AN, DN, DM and CM cut out one blue quadrilateral DPQR and three red pieces: AMP, BMQN and CNR. The page's exact claim is

> `Area(DPQR) = Area(AMP) + Area(BMQN) + Area(CNR)`

The logic test checked it for all 440 positions of M and N on a 21 by 21 grid where the crossings exist, for 500 random positions and canvas sizes, and against a second transcription of the applet's own three crossings. It held every time. The one leftover grid position puts M at A and N at C: AN and CM become the same line, the applet's Intersect returns NaN and Draw leaves those two fills out. An old 2008 copy of the article says N is on side CD; the current article and the applet both put N on BC, so this port follows BC.

## Two ways to cover half a square

With a [triangle](wiki:Triangle) as a carpet, each of the two coverings is exactly half the square. Triangle ADN has base AD equal to a whole side S, and N is another side S away from it, so its [area](wiki:Area) is S&sup2;/2. If M is m units down from A, triangles ADM and BCM have areas S&times;m/2 and S&times;(S&minus;m)/2; together they are also S&sup2;/2.

> `Area(ADN) = Area(ADM) + Area(BCM) = S&sup2;/2`

## Take away what they share

The two coverings overlap in triangles ADP and NQR. Subtract that shared part from both halves and the leftovers have to match:

> `blue = S&sup2;/2 &minus; overlap`
> `red = S&sup2;/2 &minus; overlap`
> `therefore blue = red`

The article's simpler picture makes the same point without any formulas: triangles BMD and BMC share the base BM and the same height, so after removing their common piece BMR, triangles DMR and BCR are equal. That is a well-known fact about the diagonals of a [trapezoid](wiki:Trapezoid).

## The floor version

Imagine a floor covered exactly by carpet pieces with no gaps. Slide one piece: it now lies on top of another carpet and leaves an uncovered patch behind. Those two patches always have equal area, because the moved piece itself did not change size. Tick “Show names” to watch P, Q and R travel as you drag M and N.

:::tip
Try the midpoints: the blue quadrilateral covers 24,000 square units, and the three red pieces cover 4,500, 15,000 and 4,500.
:::
