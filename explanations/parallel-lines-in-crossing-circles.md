---
game: "This is a picture, not a game: two circles cross, and the two straight pieces through the crossings always come out the same length."
howToPlay: Drag P, Q, A or D, or focus one and use the arrow keys. Tick the boxes to show names, the claim and the helper lines, and choose what A and D may adjust.
---

Two circles cross at P and Q. One straight line goes through P and leaves the circles at A and B; another, parallel to it, goes through Q and leaves them at C and D. The surprising part is that the two [chords](wiki:Chord_(geometry)) AB and CD are always the same length.

## The old book's claim

The page quotes problem 12 from Hall and Stevens's 1904 edition of Euclid: *If two circles cut one another, any two parallel straight lines drawn through the points of intersection to cut the circles, are equal.* The logic test drew more than two hundred different proper layouts, with slanted, horizontal and vertical common chords, and found `AB = CD` every time to within a millionth of a drawing unit. The claim is about proper chords: if a line only grazes a circle at a crossing, one end collapses onto that crossing and there is no chord to measure.

## Perpendiculars and midpoints

Drop perpendiculars from the centres E and F to the two parallel lines. The old book's [Euclid](wiki:Euclid) III.3 says a line from a circle's centre that cuts a chord at right angles also cuts it in half. So U, V, W and X are the midpoints of AP, CQ, BP and DQ: each is the meet of a chord with the [perpendicular bisector](wiki:Perpendicular_bisector) from its circle's centre. The test checked this on every layout as well.

> `UW = UP + PW` and `VX = VQ + QX` (signed lengths)

These are just the midpoint identities written along the two lines. Because the lines are [parallel](wiki:Parallel_(geometry)), the four feet make a [rectangle](wiki:Rectangle) UVXW, so `UW = VX`. Then `AB = 2·UW = 2·VX = CD`. Read without signs there are three cases to separate; with signed lengths the same equation covers them all.

## How the applet keeps the lines parallel

The circles are drawn through the three points P, Q, A and P, Q, D. When A or P is dragged, FixD() places D where the line through Q parallel to PA meets the second circle; a drag of D or Q does the same for A. Each chord's far end is then the other crossing of its line with the other circle. The logic test transcribed these steps straight from the bytecode and compared them with the port stroke by stroke, in both adjust modes.

## What the checks found

The equal-chords claim and the midpoint identities held on every valid configuration the test generated. Two quirks stay from the original: its about box still calls itself "Pythagorean Theorem, Proof #36", and its `Other()` routine switches to a second circle crossing when the first is within three drawing units of the reference. For a very short chord that can pick the crossing itself; the page's theorem does not apply there, and the status line says the picture has collapsed instead of reporting a false equality.

:::tip
Tick Hint and then drag P. The dashed lines through E and F stay at right angles to the chords, and the two lengths in the status line keep agreeing.
:::
