---
game: Move two points around a circle and watch a pair of parallel lines cut off a piece of it.
howToPlay: Drag A or C, or focus one and press the arrow keys. Tick Show names or Show hint to see how the lines are built, and press Reset to start again.
---

Take two points on a circle. The drawing finds two parallel lines that fence off a slice of the circle, and the size of that slice is decided by just one thing: how far apart the two points are around the circle.

## Finding E and B

Let D be the centre. The [chord](wiki:Chord_(geometry)) AC has its midpoint M on the line from D that meets it at a right angle. Follow that line from M to the circle: you land on E, the middle of the shorter [arc](wiki:Arc_(geometry)) AC. Now draw the line through D [parallel](wiki:Parallel_(geometry)) to AC; where it meets the circle, away from A, is B.

## The second parallel line

Join B to C. Through E draw another line parallel to BC, and call its other meeting point with the circle Z. The chords EZ and BC are parallel, so the four points Z, B, C, E fence off one band. The hint also shows K, where the line AB crosses EZ, and marks the two equal arcs EA and ZB that Euclid's proof uses.

## How big is the band?

If the shorter arc AC is a fraction `f` of a whole turn, the band has exactly fraction `f` of the circle's area: `band area = f × πR²`. The opening picture puts A and C at the corners of an [equilateral triangle](wiki:Equilateral_triangle): the arc is 120°, so `f = 120/360 = 1/3` and the band is one third of the circle. The same idea gives 1/4 for a square's side and 1/5 for a pentagon's: each is a side of an inscribed [regular polygon](wiki:Regular_polygon). The logic test measures the band for many arcs and checks every one of those fractions. The article adds that a heptagon cannot be made with ruler and compass, though here you can simply drag the points to that angle.

:::tip
Drag A closer to C and watch the band shrink. Drag A halfway around the circle so AC is a diameter: the band takes exactly half the circle.
:::
