---
game: Move a point in a triangle and watch where a circle cuts the sides; there is nothing to win or lose.
howToPlay: Drag the four dots, or focus one and use the arrow keys. Tick the boxes to show names, the first meeting point or the new one.
---

Three lines from one point cut the sides of a triangle. Draw the circle through the three cut points, and it cuts the sides again in three new points. Lines from the corners to those new points still meet at one point. That is Terquem's theorem.

## The first three lines

Here the cevian through `M` meets `BC` at `D`, the one through `B` and `M` meets `CA` at `E`, and the one through `C` and `M` meets `AB` at `F`. With lengths measured in a consistent direction, [Ceva's theorem](wiki:Ceva%27s_theorem) says `AF/BF &times; BD/CD &times; CE/AE = 1`. The logic test checked this product on 180 grid figures and 385 more random ones, including points outside the triangle; the largest departure from 1 was under `4 &times; 10<sup>-10</sup>`.

The original page's first sentence lists D, E and F on AB, BC and AC in that order. The applet's own code computes them on BC, CA and AB, which is also what its power-of-a-point equations need. We follow the applet and the proof here; the test confirms that the page's prose is generally false.

## The circle's second crossings

[Power of a point](wiki:Power_of_a_point) at each corner gives `AF &times; AF' = AE &times; AE'`, `BD &times; BD' = BF &times; BF'` and `CE &times; CE' = CD &times; CD'`. Dividing these three equations and using Ceva's product turns it around: `AF'/BF' &times; BD'/CD' &times; CE'/AE' = 1` as well. All four equations were checked on the same figures and held to about `3 &times; 10<sup>-6</sup>` in screen pixels.

The page says the [circle](wiki:Circumcircle) crosses the sides in three other points. Strictly, it crosses the *lines* of the sides: in 73 of the 178 ordinary grid figures at least one new point sits on an extension rather than the segment. Also, the applet keeps a one-pixel tolerance when choosing the second crossing, so when the two crossings nearly coincide it can keep the first one; the test found 2 such figures and the port reproduces that choice.

## Where the new lines meet

By the converse of Ceva's theorem, the second product of 1 means `AD'`, `BE'` and `CF'` are concurrent. The port computes `M'` from the first two lines and measures how far it is from the third: the worst miss over all grid and random figures was below `2 &times; 10<sup>-10</sup>`. The applet simply skips a redraw when two of the four points are within a pixel in one coordinate; this page hides the construction instead of leaving an old picture on screen.

:::tip
Drag `M` far outside the triangle and watch the blue product stay 1 even when some ratios turn negative. Then tick both Show boxes to see the two meeting points at once.
:::
