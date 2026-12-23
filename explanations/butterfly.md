---
game: Lines cross a stack of circles and make a shape like a butterfly. Watch the place where the lines meet.
howToPlay: Drag M, A or C with a mouse or finger, or focus a point and use the arrow keys. Change the number of circles, press Permute, then press Check the claim.
---

A butterfly looks like a drawing game, but one small length never changes when you move its wings. The surprise is that the point in the middle stays exactly halfway between the two places where the wings cross the horizontal line.

## One circle: the plain butterfly

Take a [chord](wiki:Chord_(geometry)) PQ of a circle and let M be its midpoint. Draw two more chords through M, from A to B and from C to D. Join A to D and C to B; they meet PQ at X and Y. The [butterfly theorem](wiki:Butterfly_theorem) says M is also the midpoint of XY: `MX = MY`. With one circle on the page, the logic test checks this on hundreds of drawings and it holds every time.

## Why the midpoint stays put

M is the midpoint of PQ because the line PQ is at right angles to the radius OM. For every chord AB through M, the two pieces on either side of M multiply to the same number, whichever way the chord is tilted: `MA &times; MB = r&sup2; - OM&sup2;`. That is the [power of the point](wiki:Power_of_a_point) M inside the circle. Similar triangles then give `MX&sup2;/MY&sup2; = (r&sup2; - MX&sup2;)/(r&sup2; - MY&sup2;)`, so `MX = MY`. The test checks the product on both spikes of every circle.

## More circles, any pairing

The applet actually shows the 2N-wing version: N circles share the center O, and two spikes through M cut circle i in A<sub>i</sub>, B<sub>i</sub> and C<sub>i</sub>, D<sub>i</sub>. Pair A<sub>i</sub> with D<sub>p(i)</sub> and C<sub>i</sub> with B<sub>p(i)</sub> for any [permutation](wiki:Permutation) p. If X<sub>i</sub> and Y<sub>i</sub> are where those lines cross PQ, then `1/MX&#8321; + &hellip; + 1/MX<sub>N</sub> = 1/MY&#8321; + &hellip; + 1/MY<sub>N</sub>`. The logic test checks this for all N from 1 to 10 and, for N up to 6, tries every permutation: the sum never changes. For N = 1 the formula says `1/MX = 1/MY`, which is the plain butterfly theorem again.

## What breaks it

The equality needs M to be the midpoint of the chord in *each* circle. The applet starts with M on the line through O at right angles to PQ, so that is true. Drag M sideways and it stops being true: the test checks that the two sums then differ. This is a feature of the original applet, not a mistake in the theorem. The original page prints the theorem and five proofs; the applet itself sits on its [2N-Wing Butterfly Problem](https://www.cut-the-knot.org/Curriculum/Geometry/Butterfly.shtml) page, while the proofs are on the [Butterfly Theorem](https://www.cut-the-knot.org/pythagoras/Butterfly.shtml) article.

:::tip
Try one circle first and press Check the claim. Then set the slider to ten circles and press Permute: the butterfly changes, but the two sums still agree.
:::
