---
game: "This is a drawing, not a game: several circles meet at one point, and a polygon has one corner on each circle."
howToPlay: "Drag a circle's centre or a corner of the polygon, or focus a point and use the arrow keys. Use the box for how many circles to show, and press Reset for a new starting corner."
---

Start anywhere on the rightmost circle and draw a line through the place where it meets the next circle. Keep going from circle to circle. Something surprising happens when you come back to the first circle: you land exactly where you began.

## One point, many circles

Every [circle](wiki:Circle) in the picture passes through the same point O. Two neighbouring circles cross once at O and once more at a coloured dot. Number the circles from the rightmost one, and call the dot between circles 1 and 2 P₁, between 2 and 3 P₂, and so on. Each side of the polygon is drawn straight through its own dot, from one circle to the next. The page's first claim is exactly this: the sides pass through the circles' intersections.

## Why the walk comes home

The page's main claim is that the final and the initial points always coincide. It is true. An [inscribed angle](wiki:Inscribed_angle) depends only on the arc it sees, not on where on the circle its corner sits. So when you move the first corner, the angles at the next corners stay fixed; the last line must still meet the first circle at that same corner. The logic test followed the whole construction for every setting from 3 to 10 circles, at hundreds of starting points, and the gap was under a millionth of a unit. One honest caution: the Java applet picks "the other crossing" with a one-unit shortcut. When a corner starts within one unit of a crossing, that shortcut can jump or stop. With the correct choice of the farther crossing the walk always closes; the test shows a jump of 0.23 units in one such case.

## When the polygon is regular

The page adds a second claim: with equal radii and centres evenly spaced on a circle, the polygon is always [regular](wiki:Regular_polygon), whatever first point you choose. That is true too. The test built the exact arrangement for 3 through 10 circles and 72 starting points each: all sides of each polygon were equal to within a millionth of a unit. The old applet rounds its starting centres to whole pixels, so its radii are only nearly equal and its sides can differ by a few units; the claim belongs to the exact geometry, not to those rounded pixels.

## Where this picture came from

The cut-the-knot page cited below now shows a GeoGebra sketch dated 1 October 2015, not the Java applet. This port follows the applet's bytecode instead: the common point is the middle of the board, each starting circle has radius 24% of the shorter side, centres sit at equal angles, and the spinner allows 3 to 10 circles. The one change is that a dragged centre stays on the board and at least 12 units from O, so no circle collapses. Drag a hollow centre to change a circle, or a filled corner to choose a different walk.

:::tip
Try setting 10 circles, then drag one centre far from O: the polygon bends, but the walk still returns to its start.
:::
