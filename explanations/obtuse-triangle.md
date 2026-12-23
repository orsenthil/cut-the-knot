---
game: "This is a picture, not a game: three points sit on a circle, and the opposite point is marked for each one."
howToPlay: "Drag A, B or C around the circle, or focus one and use the arrow keys. Choose a triangle from the list, then tick \"Show hint\" to see why six of the eight triangles are obtuse."
---

Move the three points anywhere you like on the circle. However you move them, eight triangles can be built by picking one point from each opposite pair. Very few of them are acute. Here is the exact count and the reason behind it.

## The claim, exactly

The applet's own cut-the-knot page says: of the eight choices, there are *always* six obtuse triangles and two acute ones, so the chance of picking an obtuse one is `6/8 = 3/4`. The check behind this page tried 127,448 different arrangements on a one-degree grid, leaving out only coincident points and pairs at opposite ends of a diameter. In every one of them the count was exactly `6` obtuse and `2` acute. Those two acute choices are a triangle and its image turned halfway round the circle. At a diameter the word `right` appears instead: this is the applet's own third verdict, and the claim is about three points in [general position](wiki:General_position).

## A semicircle decides it

Every triangle drawn here has the same [circumcircle](wiki:Circumcircle). An [inscribed angle](wiki:Inscribed_angle) is half the arc it cuts off. If three chosen points fit inside an open half of the circle, the arc left over is more than a half turn, so the angle facing it is more than `90&deg;` and the triangle is obtuse. If they do not fit in any semicircle, all three angles are smaller and the triangle is acute. A point and its opposite mark the two ends of a diameter, so by [Thales' theorem](wiki:Thales%27_theorem) a chosen opposite pair makes a right angle.

## Why six sectors give six obtuse triangles

Attach to each of the six marked points the half of the circle on the far side from it, as the "Show hint" box does. Three chosen points all fit in one open semicircle exactly when their three attached halves overlap. The six diameters that bound those halves cut the circle into six sectors, and each sector is covered by exactly one of the eight choices. That accounts for the six obtuse triangles; the two choices left over are the acute pair. The check tests this one-to-one match for every arrangement, not just the equilateral one the applet opens with.

## What the check found

Besides the count, the check re-derives the applet's angle test from its bytecode (`ComputeSignedAngle`, then `obtuse`, `right`, `acute` in that order) and compares it with the port on 32,400 arrangements, including all eight triangles and the three hint arcs each time. This page follows the applet's own page, "Eight Selections in Six Sectors"; the related "Are Most Triangles Obtuse?" article on the same site is a reader about other models of [geometric probability](wiki:Geometric_probability) and does not embed this applet. Keyboard movement and the reset button are added here for accessibility; the rules, the verdict words and the hint are the applet's.

:::tip
Try dragging B close to A and then selecting ABC: the gap left over grows past half the circle, and the verdict changes from acute to obtuse.
:::
