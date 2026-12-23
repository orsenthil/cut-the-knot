---
game: "This is a picture, not a contest: make the triangle as long around its edge as you can while A, B and C stay the same distance from P; there is nothing to win or lose."
howToPlay: Drag A, B or C round its circle (or drag P to move all three circles), or focus a dot and use the arrow keys. Tick Show hint to see the hidden ellipse, and press Reset to start again.
---

Fix a point `P` and three distances from it. Put `A`, `B` and `C` anywhere on their circles: among all those triangles, the one with the longest perimeter is the one where `P` is the [incenter](wiki:Incenter).

## The longest perimeter, and the centre

The incenter triangle has the maximum perimeter. If `r` is the inradius then `a·sin(A/2) = b·sin(B/2) = c·sin(C/2) = r` with the three half-angles adding to `π/2`, and at that triangle every `AP`, `BP` and `CP` bisects its angle. That position really is the maximum, not just a stationary point.

## Why an ellipse decides

Hold `B` and `C` still and drag only `A` round its circle. Then `BC` never changes, so the perimeter goes up and down exactly with `f(A) = AB + AC`. The level sets of that sum are confocal [ellipses](wiki:Ellipse) with foci at `B` and `C`: on any one such ellipse `AB + AC` is constant. Where `A`'s circle simply crosses an ellipse, `f` is still rising on one side and falling on the other, so it cannot be a local maximum there. Only where the circle is tangent to an ellipse can `f` stop.

## Mirror angles and the bisector

An ellipse has a mirror property: at any point of it, the [tangent](wiki:Tangent) makes equal angles with the two focal radii, so the perpendicular to the tangent bisects the angle between them. The gradient of `AB + AC` makes equal angles with `AB` and `AC` for the same reason. At a point where `A`'s circle is tangent to the ellipse, the two curves share a tangent at `A`; the perpendicular to a circle's tangent is its radius, so `AP` itself is that bisector — the page calls it finished exactly when `|angle BAP − angle PAC| &lt; 0.5°`. The drawn tangent is only a guide; the angle test decides.

## A correction: how many tangent ellipses?

Tangency alone does not mean a global maximum. With `B` and `C` held fixed, `f(A)` can have **two** local maxima and **two** local minima as `A` travels round its circle — four tangent ellipses, only the largest of which gives the global maximum. What is true is local: maximise one vertex at a time and each step forces its segment from `P` to bisect its angle; doing that at all three vertices at once leaves only the incenter position. Existence is never in doubt — the perimeter is continuous on the compact product of three circles, so a maximum is attained, and the argument above shows it must be the incentre. To try it: drag `A` slowly while Show hint is on and watch for the moment its circle and the green ellipse touch instead of crossing.

:::tip
Switch to Adjust circles, drag P off to one side, then switch back to Move points and hunt for all three bisectors at once: the perimeter readout peaks exactly when P becomes the incenter.
:::
