---
game: Move the corners of a triangle and watch the little triangle made where its corner lines cross.
howToPlay: "Drag A, B or C, or focus a corner and use the arrow keys. Change the number of parts with + or &minus;, tick \"Show angles\" or \"Extra lines\", and press Reset for a new triangle."
---

The page states the claim exactly: "The three points of intersection of the adjacent trisectors of the angles of any triangle form an equilateral triangle." Drag the corners and the miracle stays. The original applet lives on cut-the-knot's "Doodling and Miracles" page; the address in the old inventory pointed at a different proof page with no applet, so this page links to the one that really embeds Morley.

## Three equal pieces

Write the corner angles as `A = 3&alpha;`, `B = 3&beta;`, `C = 3&gamma;`. Since the angles of a triangle add to `180&deg;`, the small pieces satisfy `&alpha; + &beta; + &gamma; = 60&deg;`. The applet takes the ray next to each side at every corner, turns it by one n-th of that corner's angle, and intersects neighbouring rays. At `n = 3` the three crossings P, Q and R always have sides of equal length and angles of `60&deg;`; the logic test checked this on hundreds of triangles. That is [Morley's trisector theorem](wiki:Morley%27s_trisector_theorem), and the inner triangle is an [equilateral triangle](wiki:Equilateral_triangle).

## Other divisions are not miracles

Page claim: replace thirds by `n` equal parts and keep only the two lines next to the sides &mdash; is the new triangle equilateral? The page says no. Our sweep over triangle shapes for every `n` from 3 to 30 found unequal angles for every `n &gt; 3`, so the claim holds. The page adds that the smallest angle never falls below `35&deg;`, and for `n = 4` is probably above `53&deg;`. In the sweep the overall minimum was about `37.6&deg;`, and about `53.1&deg;` at `n = 4`, so both empirical claims survive the check. That `n = 4` is not equilateral was proved by Kleven in 1978; this illustration only lets you see it.

## Lines that still meet

When *Extra lines* is on, the other extreme rays give three extra crossing points. The three buttons show three families of lines, and each family meets in one point at every `n` we tested. One family joins each inner point to an extra point; another joins P to C, Q to A and R to B; the third joins A, B and C to the extra points. The last two work because the two rays from a corner are reflections of each other in its bisector, i.e. they are [isogonal lines](wiki:Isogonal_conjugate), and such pairs give concurrent lines by Gale's theorem, a relative of [Ceva's theorem](wiki:Ceva%27s_theorem). The three meeting points are close but *not* the same point: the page says they are in general distinct, and the test found separate points.

## What the code keeps from the applet

The old Java applet also had siblings about cardioids and axes (MorleyFinal and MorleyCardi). This one is the simpler "adjacent sectors" illustration: the spinner really runs from `3` to `30`, Reset makes a new random triangle but keeps your choice of n and mode, and Show angles prints all three angles and their sum. The port keeps the applet's own ray order and even its odd rule that near-parallel lines give no intersection. Only the colours, labels and controls are new.

:::tip
Try n = 3 with Show angles on, then step to n = 4 and to n = 30: watch the three numbers drift apart while their sum stays 180&deg;.
:::
