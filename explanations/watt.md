---
game: Pull the dots of a three-rod linkage and watch the middle dot trace its path; there is nothing to win or lose.
howToPlay: "Drag any dot, or focus it and press the arrow keys. Tick Trace to keep the middle dot's path, and Set points to move the dots freely."
---

Three rods, two fixed pivots, and one point held a fixed fraction of the way along the middle rod. James Watt (1736&ndash;1819) used this linkage to keep a steam engine's piston rod straight. It dates from the 1780s, not 1874: Watt died in 1819.

## Every rod is a circle

A rod keeps its length, so hinge B is always the same distance AB from pivot A: B rides a [circle](wiki:Circle) round A. Hinge D rides a circle round E, and the middle point C stays at the same fraction of BD, so `BC/BD` never changes while the rod swings (drag C along the rod to change it).

That is why dragging one hinge moves the other. When B moves, D must be both BD from B and DE from E: the two circles meet in at most two points, one on each side of the line BE. A real [linkage](wiki:Linkage_(mechanical)) cannot jump between them, so the picture keeps the meeting point on the side it was already on. Where the circles stop meeting, the rods lock and the dot refuses to follow: drag the other hinge instead.

## The waist of the eight

Put the pivots on a horizontal line, symmetric about the middle. Call the outer rods `L = AB = DE`, the middle rod `M = BD`, and `2a = AE`, with C the midpoint. The path of C is an algebraic curve, symmetric in both axes, and at the centre it crosses itself exactly when the rods can fold into one straight line:

> `AE = 2L &minus; M`

Then the crossing is at the centre and both branches are tangent there, so the figure has a waist rather than a clean X. The two branches hug the same straight line, one from each side: that is the &ldquo;two almost straight segments&rdquo; around the waist. With any other distance between the pivots the waist does not form &mdash; which is why the same dragging can show very different curves.

## Almost straight

Near the waist, measuring `y` along the straight line and `x` sideways, the curve is

> `x &asymp; &plusmn; &radic;(M / (2aL&sup2;)) &middot; y&sup2;`

The sideways drift grows with the *square* of the distance travelled, so it stays tiny over a short stroke. With `L = 180`, `M = 120` and `a = 120` the coefficient is about `0.004`: 20 units from the waist the curve is only 1.6 units off the line. That is how a circular motion becomes a nearly straight one, and why Watt called it a parallel motion. It is only nearly straight: the drift vanishes only at the waist itself, and an exact straight line needs a different linkage, such as the [Peaucellier linkage](wiki:Peaucellier_linkage).

:::tip
Tick Trace, then drag B until the rods nearly fold: the middle dot slows, the path turns back on itself, and the two branches of the 8 come together.
:::
