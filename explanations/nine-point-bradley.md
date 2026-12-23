---
game: "This is a picture, not a game: drag a triangle and watch its three special circles keep making the same shapes."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Tick the boxes to show point names, extra lines or the final circle.
---

Every triangle has a [nine-point circle](wiki:Nine-point_circle). Here we draw three different triangles at once — each made from the [Fermat point](wiki:Fermat_point) and two corners — and look at their three circle centres. They behave in a surprising way.

## Three triangles, three circle centres

Build an equilateral triangle outward on each side of ABC. The lines from each corner to the far tip of the opposite equilateral triangle meet at F (the [Napoleon](wiki:Napoleon%27s_theorem) construction). For each pair of corners, call the remaining corner A<sub>i</sub>. Triangle A<sub>i</sub> A<sub>j</sub> A<sub>k</sub>F has three side midpoints; their circle is its nine-point circle, and its centre is T<sub>i</sub>. These are three *different* circles, not the single nine-point circle of ABC: that older theorem puts side midpoints, altitude feet and more on one circle of one triangle.

## Three parallel Euler lines, one meeting point

The [Euler line](wiki:Euler_line) of a triangle joins its centroid to its circumcenter, and it also passes through the nine-point centre. The applet draws the line through T<sub>i</sub> and the triangle's centroid G<sub>i</sub>. The page claims all three lines are parallel to AF, BF and CF respectively, and that they all pass through G, the [centroid](wiki:Centroid) of ABC: `G = (A + B + C) / 3`. The logic test checks the parallelism and the common point on more than two thousand configurations: both hold, with only rounding error left over.

## An equilateral triangle inside one circle

Now look at T<sub>a</sub>T<sub>b</sub>T<sub>c</sub>. Because the three Euler lines are equally tilted, the perpendiculars from F down to them are equally tilted too; those feet are exactly T<sub>a</sub>, T<sub>b</sub>, T<sub>c</sub>. So each angle `FT<sub>i</sub>G` is 90°, which puts F, G and the three T points on one [circumcircle](wiki:Circumcircle) whose diameter is FG, and makes T<sub>a</sub>T<sub>b</sub>T<sub>c</sub> an [equilateral triangle](wiki:Equilateral_triangle). Tick "Show statement" to see that circle and the three 60° angles; the test verifies all four page claims, including the right-angle feet, in every usable case.

## One honest caveat about the word Fermat

The applet turns every equilateral apex with the same `+60°` sign. That gives the distance-minimising Fermat point when the triangle is drawn the way it starts, with all its angles below 120°. Turn the triangle over, or give it a corner of 120° or more, and the constructed F moves outside: the closest-point answer is then that obtuse corner instead. The four claims still hold for the point the applet actually draws, and this port keeps that point. The live cut-the-knot page still carries the full explanation but no longer runs its Java applet — it shows a Java VM notice, as does a 2018 Wayback capture; the rules and option names here come from the applet's own bytecode.

:::tip
Tick "Show premises" and drag a corner: the three pale nine-point circles change size, but the bright centres still form an equilateral triangle.
:::
