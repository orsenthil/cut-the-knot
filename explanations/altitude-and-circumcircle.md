---
game: "Move a triangle and watch three special dots: they always land on the circle through the corners; there is nothing to win or lose."
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show the altitude lines, the equal lengths, point S and its circle.
---

The circle through the three corners seems to know where the [orthocenter](wiki:Orthocenter) will go: whenever H is reflected in a side, the new dot falls on that same circle.

## Where the three dots come from

Each [altitude](wiki:Altitude_(triangle)) meets the opposite side (or its extension) at a foot: H<sub>a</sub> on BC, H<sub>b</sub> on AC and H<sub>c</sub> on AB. The altitude lines meet at H. The green dots are the [reflections](wiki:Reflection_(mathematics)) of H in those side lines: `K<sub>a</sub> = 2H<sub>a</sub> − H`, and likewise for b and c. The logic test checked all three against the circle for 4,006 triangles, including obtuse ones: every one lies on it.

## Why the foot is halfway

Let K<sub>a</sub> be the second point where the altitude AH<sub>a</sub> meets the [circumcircle](wiki:Circumcircle). The page's proof compares two angles: the right triangles CAH<sub>a</sub> and CBH<sub>b</sub> share the angle at C, so `∠CAH<sub>a</sub> = ∠CBH<sub>b</sub>`; and the [inscribed angles](wiki:Inscribed_angle) subtending the same arc CK<sub>a</sub> give `∠CAH<sub>a</sub> = ∠CBK<sub>a</sub>`. Thus the altitude from B is both an altitude and an angle bisector in triangle BHK<sub>a</sub>, so it is also a median: `HH<sub>a</sub> = H<sub>a</sub>K<sub>a</sub>`. The page proves this for an acute triangle and notes that an obtuse angle needs a small change; the equality itself still held in every obtuse case we tested.

## Four equal circles and equal arcs

Reflect the circumcircle in BC and it passes through H, B and C with the same radius; the reflection S of A in H<sub>a</sub> lies on it too (`AH<sub>a</sub> = H<sub>a</sub>S`). The page adds that the circles through ABC, ABH, BCH and CAH are all equal — the test compared their radii for every triangle in the sample. It also says the arcs next to A each measure `2(90° − ∠BAC)`; that was confirmed for every acute triangle tested. For a right triangle H is a corner, so two of those four circles collapse onto a straight line.

:::tip
Try dragging one corner past the opposite side to make an obtuse triangle: the green dots stay on the circle. Then tick *Altitudes* and *Extra circle* to see the second circle and the point S.
:::
