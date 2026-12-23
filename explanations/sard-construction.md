---
game: See how one straight line can cut an exact piece, such as a quarter, off the flat line BC.
howToPlay: Drag the big dots A, B and C, press + or &minus; to change the number N, and tick the boxes to see names and equal pieces.
---

BC is the segment to be divided. Take any point A off its line. Through C draw the [parallel](wiki:Parallel_(geometry)) to AB, and on it, going to the other side of BC, lay off the length AB `N` times, ending at Q. The straight line AQ crosses BC at M. That one line does the dividing: it is a [straightedge and compass construction](wiki:Straightedge_and_compass_construction) that needs no measuring of BC.

## Two triangles of the same shape

The triangles ABM and QCM have equal angles at M, and their sides AB and CQ are parallel, so they are [similar](wiki:Similarity_(geometry)). Since `CQ = N &middot; AB`, every side of QCM is N times the matching side of ABM. In particular `MC = N &middot; BM`, and so

> `BM = BC / (N + 1)`

A appears nowhere in the answer. Move it anywhere off the line BC, above or below, and M stays put. If A is level with B and C there are no triangles: the line AQ runs along BC and no single crossing point exists. (The original applet then puts a stray dot in a corner; this page draws no M and says why.)

## N copies make N + 1 parts

The page is headed &ldquo;Dividing a Segment into N parts&rdquo;. Keep in mind that the number N set here counts the copies of AB, and BM is one part out of `N + 1`, never out of N. To get `n` equal parts, set `N = n &minus; 1`; the range 1 to 20 gives 2 to 21 parts. With `N = 1`, ABQC is a [parallelogram](wiki:Parallelogram) and its diagonals halve each other.

The construction itself finds only the first cut. The hint splits the rest, MC, into N equal pieces; with a compass you would simply step the length BM along it. The logic test confirmed the cut in exact arithmetic for every N from 1 to 20, on level and slanted segments.

## One line out of Al-Nayrizi's

The original page says this is part of a construction by [Al-Nayrizi](wiki:Al-Nayrizi), who lived around the year 900. That is right: [Al-Nayrizi's construction](../al-nayrizi-construction/) marks N steps on both parallel lines and draws N joining lines, one for each cut. AQ is exactly the first of them. SaRD draws that one line and stops.

## Other fractions

The [explanation](https://jwilson.coe.uga.edu/Texts.Folder/SRR/SaRD.html) linked from the original page presents the construction as the work of SriRanga S. Dattatreya, with help from Ravi E. Dattatreya (1996), and goes further. The length laid off from C need not be a whole number of copies: if `CQ = r &middot; AB`, then `BM = BC / (1 + r)`, so `r = 1.5` cuts off two fifths. And if you mark Q on A's side of BC instead, with `CQ = (1 &minus; 1/n) &middot; AB` for a whole number n of 2 or more, the line AQ meets BC carried on past C, exactly `n` times as far from B as C is.

:::tip
Try this: set N to 20 and most of the copies run off the board. Now drag A to just below B, so that AB is very short. All twenty copies fit, and BM is still exactly one part in 21.
:::
