---
game: Two circles and four straight lines make a picture with eight matching pieces; there is nothing to win or lose.
howToPlay: Drag the four dots to move the circles, or focus a dot and use the arrow keys. Tick “Show statement” to mark the matching pieces.
---

A line that just touches a [circle](wiki:Circle) is called a tangent. Two separate circles can have four lines that touch both at once. Where an outer line meets an inner one, something surprising happens: the little pieces cut off there all have the same length.

## Four lines, four corners

The applet draws two pairs of common [tangents](wiki:Tangent): an outer pair that leaves both circles on the same side of the line, and an inner pair that crosses the gap between them. Each outer line meets each inner line, giving four crossings. The logic test checked over a thousand positions: all four lines exist when the centres are farther apart than the two radii added together. When the circles overlap, or one sits inside the other, there are no four crossings and the picture hides the marked pieces. The original also chooses which pair is drawn first from the side the two size dots point; when they point opposite ways it reuses the inner pair for both, so the four-corner picture disappears. That quirk is kept here.

## Why the eight pieces match

From one corner, two lines touch the same circle, so the pieces from that corner to the two touch points are equal: `AK = EK`. On the same line, the far corner gives `BK = FK`. Because `FK = EK + EF`, the whole piece between the two touch points is `AB = AK + BK = 2 EK + EF`. On the other outer line the same argument gives `CD = 2 FL + EF`. Outer tangents between the same two circles are equal, so `AB = CD`, and subtracting gives `EK = FL`. The logic test checked both equations and the conclusion on every four-corner position in its grid, and compared the common length with a closed formula found independently from the two tangent directions.

## The other picture

The page shows a second diagram where one corner lies outside the piece it was measured against. The same calculation still works if one of the measured pieces is counted negative; the test checked that signed version. The page also mentions the [radical axis](wiki:Radical_axis): any point on it has equal tangent pieces to both circles, which the test verified directly. No claim on the page needed correcting.

:::tip
Make the two circles the same size: the outer pair of lines becomes parallel, yet the eight pieces still match.
:::
