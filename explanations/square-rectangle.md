---
game: "This is a picture to explore, not a game to win: a square and a long slanted box are cut into the same pieces."
howToPlay: Slide the blue dots A, B and U left or right, or pick one and press the arrow keys. Tick Colorful to see where each piece goes.
---

A square can be cut up and put back together as a long thin rectangle, with nothing left over and nothing overlapping. Two shapes that can be built from the same pieces are called [equidecomposable](wiki:Dissection_problem), and they must have the same area.

## Why the areas agree

Write `s = AB` for the side of the square, `w = AU`, and `d = DU`. By [Pythagoras](wiki:Pythagorean_theorem), `d&sup2; = s&sup2; + w&sup2;`. The rectangle DEFU is `d` long and is made exactly `s&sup2;/d` wide, so its area is `s&sup2;`. Its far side EF crosses the square's side AD a distance `t = s&sup2;/w` below D, and seen as a leaning shape with upright base `t` and width `w` its area is again `wt = s&sup2;`.

## The pieces only slide

Cut the square along lines parallel to DU, `t` apart going down. The first strip below DU already lies inside the rectangle and stays put. The next strip slides a distance `s` to the right, the one after that `2s`, and so on, and each lands between DU and EF. The small triangle above DU is cut by the perpendicular from C: one part slides left by `s` to the end DE, the other moves right and down to the end FU. The page speaks of translation *and rotation*, which is allowed, but here no piece ever turns: [translations](wiki:Translation_(geometry)) are enough. All the slides are sums of the two steps `(s, 0)` and U &minus; D, so the square and the rectangle are two tiles for the same [lattice](wiki:Lattice_(group)) of shifts.

## How long, and how many pieces

The rectangle's length divided by its width is `d&sup2;/s&sup2; = 1 + (w/s)&sup2;`. The picture needs U to the right of B, that is `w &gt; s`, which is exactly a rectangle more than twice as long as wide. That agrees with the page's remark that the applet only handles a sufficiently elongated rectangle. At exactly 2 the cuts would still work, but the applet waits until U is more than 3 units past B, and so does this page.

Counting the one that stays, there are `&lceil;w/s&rceil; + 2` pieces (round `w/s` up to a whole number first). So long rectangles need many pieces. That cannot be avoided altogether: no piece cut from the square is wider than its diagonal `s&radic;2`, so a rectangle `r` times as long as wide needs at least `&radic;(r/2)` pieces, however cleverly you cut.

## From squares to everything

The page draws some consequences, and they hold. A rectangle closer to a square than 2 to 1 can be cut once down its length and the halves laid end to end, which makes it at least 4 to 1. A triangle becomes a rectangle in three pieces. So every triangle can be cut into pieces that make a square, and any two rectangles of equal area can be cut into each other, by going through the square and overlaying the two sets of cuts (there may be a shorter way, as the page suspects). The [Wallace&ndash;Bolyai&ndash;Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem) says the same for any two polygons of equal area. Building a square equal to a given rectangle with ruler and compass is Proposition II.14 of [Euclid's *Elements*](wiki:Euclid%27s_Elements).

Two small differences from the applet. It let B slide past A, which broke its colored drawing, so here B stays to the right of A and the square's side has a smallest and largest size. And it dropped a last, hair-thin strip when its height was under one unit; here every strip is kept, and the status line says when a piece is too small to see.

:::tip
Slide U until AU is just three times AB, then nudge it one step further. Which new piece appears, and how big is it?
:::
