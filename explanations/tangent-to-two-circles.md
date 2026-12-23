---
game: Two circles rest on a line and touch each other at one spot; watch how that spot moves, with nothing to win or lose.
howToPlay: "Drag the four dots: A and B slide along the line, C and D move up and down. Tick the boxes to show names, helper lines or a trail of old touching spots."
---

Two circles sit on a straight line, each touching it at one point, and they touch each other as well. Move them about and the point where they meet never strays from a surprisingly simple path.

## The second circle is forced

Say the first circle has radius `r` and the two touching points on the line are `A` and `B`, a distance `d` apart. Their centres are directly above `A` and `B`, so the two centres are `d` across and `r − s` apart vertically, where `s` is the other radius. Because the circles touch, the distance between centres is `r + s`, which gives `d² + (r − s)² = (r + s)²`, or

> `s = d² / (4r)`

This is exactly the [tangent](wiki:Tangent) rule the applet uses. The logic test checked the equality of the centre distance with `r + s` on 80 layouts, including one where the two radii are equal.

## The path of the touching point

The common point `T` lies on the line between the two centres, splitting it in the ratio `r : s`. Writing `M` for the middle of `AB`, a short calculation gives `MT² = d²/4`. So the [locus](wiki:Locus_(mathematics)) of `T` is the [circle](wiki:Circle) centred at `M` with radius `d/2` — just as the page says. The green dashed circle shows it, and the test checked `MT = d/2` on every one of those layouts; turn on Trace points to watch `T` land on it.

## Why the three lengths match

The line through `T` at right angles to the radius `CT` touches both circles there. It meets `AB` at `O`, and tangent lengths drawn from one point to a circle are equal: `OA = OT` for the first circle and `OB = OT` for the second. Hence `OA = OB`, so `O` is the midpoint `M` and all three lengths equal `d/2`. The test checked `OA = OT = OB` and that `O = M` in all 80 layouts. The applet clears a trace when A or B is dragged but keeps it when C or D is dragged; this page keeps that quirk.

## Where the picture differs

The applet chose its opening radius at random between `50` and `125`; this page fixes it at `87.5`, the middle of that range, so every visit opens the same picture. Its safeguard says that if `d` or the first radius is below `0.1`, use radius `1`; the circles then need not touch, and the status line says so instead of claiming equal lengths. Show hint also draws the locus circle, which the original did not.

:::tip
Start tracing, then slide C up and down: the blue dot runs around the green circle. Now drag C until the two radii are equal and watch T reach the very top of that circle.
:::
