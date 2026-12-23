---
game: Straight blue bands can look bent when straight spokes cross them; here there is nothing to win, just a picture to play with.
howToPlay: Move the two sliders to change the spokes and the gap between the blue bands, or drag the two dots. You can focus a dot and use the arrow keys too.
---

The two blue bundles look bowed, as though they curve towards or away from the middle. Look closely and you will not find a single curved stroke in the whole picture. Every spoke and every blue line is one [straight line](wiki:Line_(geometry)).

## A diamond made of straight spokes

Spokes run from near the middle of the top edge down to points spread along the horizontal middle line, and from near the middle of the bottom edge up to the same points. The first point is at the left end of the middle line and the last at its right end, so the outermost spokes form a diamond with the top and bottom middles as its other corners. On this 480&times;300 board the first copy of each point sits at `round(480&times;i/N) &minus; 1`, for `i = 0, 1, &hellip;, N`: one unit left of the left edge for `i = 0`, and one unit short of the right edge for `i = N`. A setting of `N` therefore draws `N+1` spoke positions. The exact spacing is `480/N`; rounding each point to a whole unit means neighbouring gaps are that spacing rounded down or up, with each point within half a unit of its exact place. Each spoke is drawn three times, shifted one unit left for the second copy and two units left for the third (with the start also shifted up by the same amount), which is what makes the spokes look thick.

## Two bundles of three blue lines

Let `y = (Height &minus; Diff) / 2`, divided as a whole number. One bundle is the horizontal lines at `y&minus;1`, `y` and `y+1`; the other is the same three lines at `Height&minus;y&minus;1`, `Height&minus;y` and `Height&minus;y+1`. The lines in each bundle are one unit apart. The distance between the middle lines of the bundles is `Height &minus; 2&times;y`: it equals `Diff` when `Height&minus;Diff` is even, and `Diff+1` when it is odd. On this board, a gap setting of 81 really puts the middle lines 82 units apart. At `Diff = 0` the two bundles lie exactly on top of each other, centred on the middle line where the spokes end.

## Straight lines, bowing eyes

The [Wundt illusion](wiki:Wundt_illusion) is named for the 19th-century German psychologist Wilhelm Wundt. It belongs to the same family as the [Hering illusion](wiki:Hering_illusion), which gives a similar effect the other way round, and the [Orbison illusion](wiki:Orbison_illusion), where straight lines look distorted over a background of radiating lines. One common explanation is that the eye overestimates the acute angles where the spokes cross the blue lines. Whatever the cause, the geometry is plain: a spoke is the single segment joining an apex to a point on the middle line, and a blue line is a single horizontal segment. The bend is in the seeing, not in the drawing — an [optical illusion](wiki:Optical_illusion).

:::tip
Try setting the band gap to 0, so the blue bundles sit on the middle line, and then raise the spokes to 49. Then return the gap to 80 and bring the spokes down to 5: the bow in the blue lines fades as the diamond empties.
:::
