---
game: Drag the corners of a shape and watch new shapes appear from the lines that cut each side in half at a right angle. There is nothing to win or lose.
howToPlay: Drag a corner with a mouse or finger, or focus it and use the arrow keys (Shift for bigger steps). Change Corners, Total iterates or Iterates shown, tick Show bisectors, or press New polygon.
---

Start with any polygon and draw the [perpendicular bisector](wiki:Perpendicular_bisector) of every side. Those lines enclose a new polygon; repeat, and a whole sequence appears. The live cut-the-knot page still embeds the original Java applet (checked in its HTML with `WIDTH=660 HEIGHT=550`), so this port follows the applet's bytecode rather than a screenshot.

## The construction

For a side from `P` to `Q`, the applet takes its midpoint `M = (P + Q) / 2` and draws the line through `M` in the direction `M + (P.y - Q.y, Q.x - P.x)`. That direction is a quarter turn from the side, so every point of the line is the same distance from `P` and `Q`. Consecutive bisectors meet at a point, and each such point is the [circumcentre](wiki:Circumcenter) of three neighbouring corners. Joining those meeting points gives the next polygon `Q1`, then the same rule gives `Q2`, and so on. The logic test checks on tens of thousands of random corners that every new corner is equally far from the two sides that made it and lies on both bisectors.

## Why four sides are special

The page reports a theorem from 1997: for a [quadrilateral](wiki:Quadrilateral), `Q2` is homothetic to `Q0` &mdash; a scaled and shifted copy, never a distorted one. The construction turns every side a quarter turn, so the sides of `Q2` are parallel to those of `Q0`; for four sides their lengths also share one scale factor. The logic test confirms the claim on all `27,405` four-corner subsets of a 6-by-5 lattice (all `16,328` convex ones, with `1,286` degenerate cases where the lines fail to meet) and on `5,000` random quadrilaterals. The scale can be smaller or larger than one, and can even be negative; square-shaped starts collapse to a single point instead.

## Beyond four sides

The page asks whether any similar relation holds when there are more than four sides, and does not claim an answer. The logic test checked `3,000` random pentagons and hexagons: fewer than one percent had a `Q2` that was a scaled copy of the start, so four sides really are special. A pentagon's bisectors can also stop meeting altogether; when that happens the port says so in the status line instead of drawing a broken polygon.

## Faithful quirks and changes

The applet calls its bisector-making routine twice on the same polygon, so each bisector is stored twice and every iterate's corner list contains its tour of the shape two times over, then four, eight and so on. The drawing is unchanged, so this port keeps the multiplicity in its logic test but draws each corner once; otherwise twenty iterates of a sixteen-corner polygon would be slow. Its intersection routine also refuses points when the determinant is below one pixel, or when a point lands exactly at `(0, 0)`, ending the whole sequence; both cut-offs are kept. The defaults are the applet's: four corners, no iterates drawn and two shown. The *New polygon* button is new &mdash; in the applet only changing `N` makes a fresh random polygon.

:::tip
Try a four-corner shape with Total iterates set to 6 and watch Q2: drag one corner and check that it stays a scaled copy of the shape you dragged. Then set Corners to 5 and see whether the pattern survives.
:::
