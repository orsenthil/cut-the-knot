---
game: Four dots sit on a circle; move a fifth dot until the two new circles touch at just one point, with nothing to win or lose.
howToPlay: Drag a coloured dot, or focus it and press the arrow keys (Shift for bigger steps). Drag the centre dot to move everything, tick Hint or Names to show the guide circle and labels, and press Reset to start again.
---

Problem 4 of the 1995 Asia Pacific Mathematical Olympiad asks for every place where a circle through P and Q can touch a circle through R and S, when the four points lie on one circle and the lines PQ and RS are not parallel. The answer is a whole circle. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/RadicalTangent.shtml) still embeds the Java applet this port follows.

## One crossing, three circles

Start with the [cyclic quadrilateral](wiki:Cyclic_quadrilateral) PQRS and its circle C. Add the circle C' through P, Q and T and the circle C'' through R, S and T. Each pair shares a chord: C and C' share PQ, and C and C'' share RS. Those chords are [radical axes](wiki:Radical_axis), so they meet at J, the radical centre of the three circles. The third radical axis, of C' and C'', must pass through that same J. The applet draws the two chords and the line TJ for this reason.

The logic test checked the point J on 1,680 quadrilaterals from a 16-by-16 angle grid, skipping the few where PQ and RS are parallel. In every one, J lay outside C and the [powers](wiki:Power_of_a_point) agreed: `JP × JQ = JR × JS`, to within 6e-14 relative error.

## The circle where touching can happen

When the two new circles touch at T, their common [tangent](wiki:Tangent) is their radical axis, so it passes through J. A tangent from J has length squared equal to its power, giving `JT² = JP × JQ = JR × JS`. Because P, Q, R and S are fixed, the right side never changes: T must lie on the circle centred at J with radius `√(JP × JQ)`. The same result follows from the [intersecting chords theorem](wiki:Intersecting_chords_theorem) the page cites.

On 12 points of that circle for each of 1,680 quadrilaterals — over 20,000 positions — the test found touching circles every time except where T sits on PQ or RS, and the identity above held to 1e-9. At such a degenerate spot the circle through P, Q and T becomes a straight line of infinite radius, exactly as the page says; the core keeps the last good circle instead of drawing one with a NaN centre. If PQ and RS are parallel the problem's own rule is broken, the crossing J does not exist and the construction stops, as it does in the applet.

## Which way do the circles touch?

Here the page's last sentence is wrong. It says that when I is inside C the circles touch externally, and otherwise internally. On the applet's own opening picture, a T at 170° around the guide circle lies inside C and the circles still touch internally; one at 10° lies outside C and they touch externally. The grid sweep found all four combinations of inside/outside with external/internal.

The real rule is which side of the line JT the two chords lie on: P and R on opposite sides of JT give external touch, and on the same side give internal touch. The test checked that criterion on more than 20,000 touching positions in the grid sweep with no exception. Three faithful quirks: the applet calls T "I" only when its two circles are within half a pixel of touching; its opening T, 20 canvas pixels right of the centre of a roughly 103.5-pixel-radius circle, is not yet touching (the 20 pixels are scaled with the picture here); and it has no Reset button, so the one here restores its opening spots while keeping your button choices. The grey centre dot is an addition: dragging it does what dragging the applet's base circle does, moving the whole picture together.

:::tip
Tick Hint, drag T around the green circle, and watch the two circles change from touching side by side to one inside the other as you cross the line through P and Q.
:::
