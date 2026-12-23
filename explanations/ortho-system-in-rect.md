---
game: Move a point around a circle and watch four marks follow it so the lines between them meet at right angles.
howToPlay: Drag A, B, C, D or P with a mouse or finger, or focus a point and press the arrow keys. Press the Show buttons to reveal helper lines, and press Check the claim to test what you see.
---

Draw a rectangle, draw the circle passing through its four corners, and put P anywhere on that circle. Drop P straight onto each of the four side lines. The four landing spots look like a small cross, but where the crossing lines meet, every pair is square. Is that luck, or must it always happen?

## The four landing spots

Let ABCD be a [rectangle](wiki:Rectangle) and let P lie on its [circumcircle](wiki:Circumcircle), but not at a corner. X, Y, Z and W are the [projections](wiki:Projection_(mathematics)) of P on the lines AB, BC, CD and DA. Put the centre at (0, 0), with corners (`±a`, `±b`) and P = (`p`, `q`). Then X = (`−a`, `q`), Y = (`p`, `b`), Z = (`a`, `q`) and W = (`p`, `−b`). XZ runs across and YW runs up and down, so they are [perpendicular](wiki:Perpendicular) at once.

## The less obvious pair

Because P lies on the circle, `p² + q² = a² + b²`. Now compare the directions of XY and ZW:

> `XY = (p + a, b − q)` and `ZW = (p − a, −b − q)`,
> so `XY · ZW = p² − a² + q² − b² = 0`.

They are perpendicular. The third pair, XW and YZ, gives the same dot product, so each of the four points is the orthocentre of the triangle made by the other three: that is an [orthocentric system](wiki:Orthocentric_system). The line XY meets ZW at K; the statement button draws the right angle there.

## The angle argument on the page

The page takes a different route. BD is a diameter of the circle, so by [Thales' theorem](wiki:Thales%27_theorem) `∠BPD = 90°`. In the small rectangles BXPY and DZPW, `∠BPX = ∠BYX` and `∠DWZ = ∠DPZ`. Those two angles sit against two perpendicular lines, so `∠BPX + ∠DWZ = 90°`. That makes XY and ZW meet at a right angle too. The test measures these equalities directly for every position of P; all of them hold wherever the applet's own construction runs.

## What the test checks, and small caveats

The logic test compares this port with a second transcription of the applet's bytecode for every 9° step around the circle on six canvas sizes, and drags each of the five handles to many targets. It checks all three perpendicular pairs, the right angle at K and at the four projections, `∠BPD = 90°` and `∠BPX + ∠DWZ = 90°`; the page's claim survives every case. The applet stops drawing when a rectangle side or the distance from P to a corner is under 2 pixels, and this port keeps that guard. Two small differences from the original: the page adds a Reset button and a Check button, because the applet only had four checkboxes; and its hint starts on together with names, as the applet did when the page set `ShowNames=1`.

:::tip
Drag P slowly all the way around the circle and watch the line XY turn while ZW turns with it; then turn on Show premise to see the four right angles that make the picture tick.
:::
