---
game: Four circles sit inside an equilateral triangle, and the challenge is to slide one point until all four circles are the same size.
howToPlay: Drag the blue point along the curved path, or focus it and use the arrow keys. Turn left and Turn right take smaller steps; Show names labels the points.
---

Slide the point and four circles change together. At one position all four have the same radius. This is a [sangaku](wiki:Sangaku), a puzzle from a Japanese temple tablet. The applet's own page is [here](https://www.cut-the-knot.org/Curriculum/Geometry/FourIncirclesInTriangle.shtml); the [proof page](https://www.cut-the-knot.org/triangle/FourIncirclesInTriangle.shtml) no longer embeds the Java applet, but its claim is the one tested below.

## The sliding point

The point `T` moves on the circle through `A` and `B`. On the arc between them, the angle `TAB` is the angle that the three lines through the corners make with the sides. The applet rotates each side ray by that angle and stretches it, so the three new points form an [equilateral triangle](wiki:Equilateral_triangle) `A'B'C'` for every position of `T`. The logic test checks that the three sides of `A'B'C'` agree at more than two thousand positions on five different triangles.

## Four equal circles

Each corner circle is the [incircle](wiki:Incircle) of a `120&deg;` corner triangle, and the fourth circle is the incircle of `A'B'C'`. An equilateral triangle of side `l` has [inradius](wiki:Inradius) `r = l&radic;3/6`, so `l = 2&radic;3 r`. The three corner incircles always have the same radius; the puzzle is to make that radius equal to `r` too. At that moment the three incenter points form an equilateral triangle of side `4r`.

## The answer, and a misprint

Write `x = AB` and `l = A'B'`. Adding the four triangle areas gives `3xr + &radic;3 r&sup2; + (3/2)lr = x&sup2;&radic;3/4`; substituting `r = l&radic;3/6` leaves `6xl + 4l&sup2; - 3x&sup2; = 0`, whose positive root is

> `A'B' = AB (&radic;21 - 3)/4 &asymp; 0.3956 AB.`

The proof page states exactly this. The applet's own page prints `AB&radic;3/(3 + &radic;21) &asymp; 0.2284 AB` near the top, which is too small by a factor of `&radic;3`; George Zettler's proof further down that same page gives the correct root. The logic test measures the configuration at the match and confirms `0.3956439...`, so the printed first line is a misprint and the two proofs are right.

## What the applet leaves out

When the radii match, the applet draws lines parallel to the three corner lines on the far side of the middle circle; each one touches the other three circles. It calls the picture finished whenever the two radii differ by less than half a pixel, so a small range of positions counts, not one exact point. The applet starts `T` at a random angle just off the sliding circle and snaps it there on the first drag; this port starts it on the sliding arc at `70&deg;`, the middle of that random range. It also adds Turn buttons, a dashed guide for the arc, and holds the last good picture when `T` leaves the arc; the circles, lines and the matching test themselves follow the applet.

:::tip
Put `T` at the top of the arc, then press Turn left a few times and watch the three corner circles shrink as the middle one grows.
:::
