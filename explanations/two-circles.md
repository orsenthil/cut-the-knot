---
game: "This is a picture, not a game: two circles roll inside a big one, each drawing the path of a point you pick."
howToPlay: Click the picture to pick a point and press Start. Drag the centre dot, or focus it and use the arrow keys, to change the two sizes; the button traces the point where the circles touch.
---

Two circles roll round inside a bigger one, and every point you pick is carried by both of them, each leaving its own trail. Usually the two trails are different curves. Pick one special point and they land exactly on top of each other: that is the [Double Generation Theorem](wiki:Hypotrochoid).

## The circles always add up to the big one

Call the big radius `R` and the two small ones `r₁` and `r₂`. The applet always keeps `r₁ + r₂ = R`: the centres sit at distances `R − r₁` and `R − r₂` from the big centre, on opposite sides, so each small circle touches the big one and the two touch each other. Dragging the centre sets `r₁ = R − |OP|` and then `r₂ = R − r₁`; with whole-pixel coordinates the touchings are exact to within a pixel. The test checks this for every radius from 1 to 119.

## Rolling without slipping draws a hypotrochoid

A circle of radius `r` rolling inside one of radius `R`, carrying a point at distance `d` from its centre, traces `z(T) = (R−r)·e<sup>iT</sup> + d·e<sup>−i(R−r)T/r</sup>`. With `d = r` the point is on the circle itself and the curve is a [hypocycloid](wiki:Hypocycloid); otherwise it is a hypotrochoid. Each step of the applet turns the centre 2° and the point by `−(R/r − 1)·2°`: exactly the no-slip turn. When `R/r` is a whole number `k`, a point on the circle has `k` cusps; when `r = R/2` it runs along a diameter ([Copernicus' theorem](wiki:Tusi_couple)), and a point inside traces an ellipse with semi-axes `R/2 ± d`. All of that is checked numerically over a full turn.

## Two circles, one curve

The only point on both circles is where they touch. There `d = r₁` for the first circle and `d = r₂` for the second, and since `r₁ + r₂ = R` the two formulas are the same curve reparametrised: `z₁(u) = z₂(−(r₂/r₁)·u)`. So whichever circle carries it, the touching point draws the same curve - the theorem [Daniel Bernoulli](wiki:Daniel_Bernoulli) found in 1725. The test compares the two curves at matching parameters for every radius, and their sampled trails point by point.

## What the page says, and what the applet does

The page is Bogomolny's column *Mathematics || Computers (Or Is It &amp;&amp;?)*, and it still embeds this applet (an `&lt;applet code="TwoCircles"&gt;` tag loading `TwoCircles.zip`) beside a second one called Copernicus. It says the blue points number 24; the applet's `drawUnits` draws 10 above and 10 below the centre, at `R/10` spacing, so 20 marks - and it is `R` that is rounded to a multiple of 24. It names ratios 2, 3, 5 and 7 as easy; dragging gives a whole `r`, so a ratio is exact only when it divides `R`: at `R = 120`, 2, 3 and 5 work and 7 does not. The Copernicus claim is confirmed exactly, and so is the double generation of the touching point.

This is not one of the *Two Circles In ...* sangaku pictures ported elsewhere on this site (square, parallelogram, third sangaku, by reflection, and parallels): those are static geometry puzzles that share the archive's name prefix. This one is the rolling-circles animation from the column, and only the TwoCircles applet - not Copernicus - is ported here.

:::tip
Press Start with the touching point traced, then drag the centre to change the ratio: the two trails stay on top of each other at every radius you pick.
:::
