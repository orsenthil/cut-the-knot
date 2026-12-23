---
game: Move a point along a curved path and watch the focus and the straight line below it; there is nothing to win or lose.
howToPlay: Drag point A, focus it and use the arrow keys (Shift for bigger steps), or move the slider. Tick the Show boxes to reveal the focus, the line, the tangent and the equal angles.
---

A [parabola](wiki:Parabola) has a special point and a special line: every point on the curve is the same distance from both. The applet this page follows turns that one rule into a picture of the [tangent](wiki:Tangent) — and a surprise about the angles it makes.

## One distance rule makes the curve

Write the [focus](wiki:Focus_(optics)) as F and drop a perpendicular from a curve point A to the directrix at A′. The page defines the curve by `AF = AA′`. With the vertex at the origin and the axis vertical, that rule becomes `y = x²/(4a)`, where `a = 50` is the focal length: F sits `a` above the vertex and the directrix `a` below it. The logic test checked `AF = AA′` for all 511 slider positions with an error below `1e-9` board units. The applet rounds the curve's height to a whole pixel, so on screen the two drawn lengths can differ by up to about two pixels — a drawing artefact, not a failure of the rule.

## Why the tangent splits the angle

Because `AF = AA′`, the triangle `FAA′` is isosceles. Let T be the midpoint of `FA′`. Then the perpendicular [bisector](wiki:Perpendicular_bisector) `AT` also bisects the angle at A. The page claims it is the tangent, and the test confirms both halves at every slider position: the equal angles agree to `1e-9` degrees and `FA′` is perpendicular to the tangent. A signed-distance calculation gives the reason: for any other curve point with horizontal offset `u`, its distance to the tangent at `t` is `−(u−t)²/(4a)`, so every other point of the curve, like the focus, lies strictly on one side. The line touches the curve only at A, which is what a tangent means. The proof is a [proof without words](wiki:Proof_without_words) in Nelsen's book, as the page says.

## What was kept, and what changed

The slider spans `−250` to `260` and starts at `50`, and all six Show switches start off, as in the bytecode. The original had no mouse dragging and no reset; here you can also drag A (its x becomes the slider value) and press Reset, which restores `t = 50` while keeping the switches. The label T appears only when names, tangent and statement are all shown, and A′ only when names, directrix and statement are shown — the applet's own conditions. At `t = 0` its angle routine divides by zero because T falls on A; this port shows a horizontal tangent and right angles instead. The live cut-the-knot page now embeds a GeoGebra figure rather than this Java applet, so the construction here follows the archived `ParabolaFocal` classes while the prose still matches the page.

:::tip
Tick statement and tangent, then slide A through 0 and out to either end: watch the two coloured arcs stay equal and the tangent swing around the focus.
:::
