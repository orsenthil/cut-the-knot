---
game: Four dots on a circle make a shape like a butterfly, and its two wing tips always land the same distance from the middle dot M.
howToPlay: Drag the dots with a mouse or finger, or focus one and use the arrow keys (hold Shift for bigger steps). Tick the boxes to show names, the upright line, equal marks or colour, then press Check the claim.
---

The surprising thing is that you can move the four corners of the quadrangle almost anywhere on the circle and the two wing tips still balance about a point M that need not even sit inside the circle.

## The figure the applet draws

The [Butterfly theorem](wiki:Butterfly_theorem) usually starts with a chord PQ whose midpoint is M. The plain version drops the chord: A, B, C and D lie on a circle, M is where the diagonals AB and CD cross, and L is the line through M at right angles to the radius OM. Here AD meets L at X and BC meets L at Y, and the page asks for `MX = MY`. The applet puts M on the upright diameter and makes PQ horizontal through it; dragging A or B moves C, and dragging C or D moves B, so M always stays on that diameter. The logic test checks the equality on 2,467 well-formed drawings, including many with M outside the circle; none failed.

## Why the two tips balance

Four points on a circle form a [cyclic quadrangle](wiki:Cyclic_quadrilateral). Its three pairs of opposite sides, cut by any line, form an involution; on the line perpendicular to OM one of its fixed points is M itself. Both pairs of opposite sides therefore meet L in points equally far from M: `MX = MY` and `MU = MV`, where U and V come from AC and BD. That balance is an [invariant](wiki:Invariant_(mathematics)) of the construction, not a coincidence of the opening picture. The test measures both pairs on more than 2,000 drawings.

## Which wings does the line cross?

The page says one pair of wings is crossed by L and the other is not. That describes the opening picture, where X and Y lie between their vertices while U and V lie outside the opposite segments; the test confirms it there. Read as a rule for every quadrangle it is too strong: over thousands of random drawings the two pairs were never both crossed inside their segments, but most had *neither* pair crossed internally. Each pair is still symmetric about M.

## Wider claims and small quirks

The page states two theorems. The first says the same symmetry holds at any of the three diagonal points of a [complete quadrangle](wiki:Complete_quadrangle); the test checked all three on 1,500 random quadrangles, including thousands with M outside the circle. The second says that if the foot of the perpendicular from the centre to any line bisects one pair of opposite-side crossings, it bisects both others; 800 constructed lines confirmed it. The live cut-the-knot page now shows a GeoGebra frame in place of the Java applet, but an archived 2010 capture embeds `PlainButterfly` at 640&times;460, so this port follows the applet's own bytecode and the unchanged theorem text. Two leftovers stay: the applet's about string says "Pythagorean Theorem, Proof #36", and P and Q are assigned in array order even when P is to the right of Q. The applet also ignores nearly parallel lines (a one-pixel test) and can keep an old X or Y, so a very close drag may show unequal tips until you move a point again; that behaviour is reproduced and checked. The original had no Reset button &mdash; this page adds one.

:::tip
Try this: drag A around the circle until M leaves the circle, then tick Show axis and Show statement and watch the two equal marks stay level with each other.
:::
