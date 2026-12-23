---
game: Watch the dots for sine or tangent at whole numbers, and see the pattern change when the numbers wrap around a circle.
howToPlay: "Press sin or tan, tick \"Modulo 2π\", and choose how many numbers to draw. Drag the blue cursor, or focus it and use the arrow keys, to inspect one dot."
---

The old cut-the-knot page still carries its Java applet notice, so the picture here is redrawn from the page's text and the applet's bytecode. The surprise is that two plots of exactly the same sine values can look completely different: one is a tidy curve, the other a set of striped bands.

## Wrap the numbers around a circle

With the box ticked, each whole number `n` is replaced by the leftover `n mod 2π`: walk `n` steps of one unit around a circle whose circumference is `2π`, and see where you stop. A full turn is `2π ≈ 6.283185`, which is an [irrational number](wiki:Irrational_number), so no whole number of unit steps ever lands exactly where an earlier one landed. Better still, the leftover positions are [equidistributed](wiki:Equidistributed_sequence): the more numbers you plot, the more evenly they fill the circle. This is the page's claim that `{n mod 2π}` is dense on the [unit circle](wiki:Unit_circle).

## The same heights in a different order

Adding or removing a whole number of turns never changes sine, so `sin(n mod 2π) = sin(n)`. Unticking the box keeps the numbers in their original order and spreads them evenly across the width; ticking it sorts the very same heights by their leftover position. The logic test checks that the rounded heights are identical at every one of the applet's eleven scales: only their left-to-right order changes, from a striped scatter into a clean wave.

## Why the stripes look almost periodic

The striped picture is not truly periodic. A real period `p` would need `p = 2πk` for whole numbers `p` and `k`, which is impossible because `2π` is irrational. But rational approximations from [continued fractions](wiki:Continued_fraction) are very good: `44 ≈ 7·2π` misses by only `0.0177` radians, and `710 ≈ 113·2π` misses by `0.00006`. After 44 or 710 steps the next point nearly repeats the old height, so neighbouring arcs line up into the bands that Bogomolny asks about and that appear on the cover of Strang's calculus book.

## Tangent, and the little clips

The [tangent](wiki:Trigonometric_functions) shoots up whenever a whole number is near an odd multiple of `π/2`. The applet keeps only the dots whose height lands on the canvas: in wrapped mode that means `|tan(r)| ≤ 1`, while in plain mode it first divides tangent by 4 and keeps `|tan(n)| &lt; 8`. Those cutoffs are the applet's own, and are why the tan picture shows only part of each branch. It also turns every computed height into a whole pixel by truncating toward zero, which is why the dots sit one pixel off an exact mathematical curve.

:::tip
Try plain sin at 1280 and 10240 numbers to see Strang's stripes, then tick "Modulo 2π" and watch the same values fall into a single smooth wave.
:::
