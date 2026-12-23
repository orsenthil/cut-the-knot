---
game: A triangle with one square corner draws two lines from that corner to the opposite side; there is nothing to win or lose.
howToPlay: Drag the three corners, or focus a corner and use the arrow keys. Tick the boxes to show names, matching angles, right angles or a hint.
---

Move the corners of a [right triangle](wiki:Right_triangle) and two lines from the square corner always keep a surprising relationship: the line to the middle of the long side and the line that meets it squarely are mirror images in the angle at that corner.

## The two lines from C

Here `C` is the square corner, `AB` the long side, `M` the middle of `AB` and `H` the point where the perpendicular from `C` reaches `AB`. The line `CM` is the [median](wiki:Median_(geometry)) and `CH` is the [altitude](wiki:Altitude_(triangle)). A [symmedian](wiki:Symmedian) is the mirror image of the median in the bisector of the angle, so the claim is that `CH` is the symmedian: `∠ACM = ∠BCH`. The "premise" box draws those two angles; the logic test checked this equality on every triangle in a large grid and on thousands more, including triangles turned sideways.

## Why the two angles match

In a right triangle the middle of the long side is equally far from all three corners: `AM = BM = CM = AB/2`. The test confirmed this formula on every case. So triangle `AMC` is isosceles and `∠MCA = ∠CAB`. The mirror rule gives `∠ACM = ∠BCH`, so `∠BCH = ∠CAB`. The acute angles of a right triangle add to `90°`, and `H` lies on `AB`, so `∠CBH = ∠ABC`. Hence `∠BCH + ∠CBH = 90°` and triangle `BCH` has a right angle at `H`.

The original page prints `∠HBC + ∠CBH = 90°` instead. But `∠HBC` and `∠CBH` are the same angle at `B`, so that line says twice `∠ABC` is `90°`. The test found it fails for every non-isosceles triangle in the grid; reading `∠BCH` for the first angle makes the proof correct. This is a slip on the page, not a different rule in the applet.

## A second way to see the same point

The altitude foot cuts the long side into pieces of lengths `AC²/AB` and `BC²/AB`. The symmedian from `C` cuts it in the ratio `AC² : BC²`. The two feet therefore coincide: the altitude *is* the symmedian here. The test checked this ratio against the applet's own projection formula for every triangle, and also checked that the applet hides the `M` label when `H` and `M` come within ten pixels of each other, as it does in the original code.

:::tip
Drag `C` until the two short sides are equal: `M` and `H` meet and both lines become one. Then tick "Show premise" and "Show hint" and compare the coloured arcs.
:::
