---
game: "This is a drawing, not a game: the dot at the centre of the circle always lands on the red line across the four-sided shape."
howToPlay: Drag the four blue dots around the circle, or focus one and use the arrow keys. Press Reset diagram to put them back.
---

Drag a blue dot and the four-sided shape changes shape, yet the red centre dot never leaves the red line. That line is the subject of Newton's theorem. Here is why it cannot move off.

## The line through the two middles

The four grey lines just touch the circle; where neighbouring lines meet, they make a [quadrilateral](wiki:Quadrilateral). Its two diagonals join opposite corners. If those corners are `V0, V1, V2, V3` in order, the [midpoints](wiki:Midpoint) of the diagonals are `E = (V0 + V2) / 2` and `F = (V1 + V3) / 2`. The line EF is [Newton's line](wiki:Newton%27s_line). The page's claim is exactly this: the centre O of the circle inscribed in the quadrilateral lies on EF. It is drawn in red, together with the centre dot.

## Equal tangents make equal sides

From one outside corner, the two [tangent](wiki:Tangent) segments to a circle have the same length: think of the two equal pieces of a string pulled tight around a pin. Doing this at all four corners gives `AB + CD = BC + AD` for the four sides of the outer shape, a fact known as [Pitot's theorem](wiki:Pitot_theorem). The logic test checks this sum on the applet's start position and on thousands of other circles; it always balances to within rounding error.

## Turn the lengths into areas

Every side of the outer shape is the same distance `R` from the centre, so the [area](wiki:Area) of a triangle with one side as its base and O as its tip is `(R / 2) × side`. Multiplying the equal sums of side lengths by `R / 2` gives

> `[AOB] + [COD] = [BOC] + [AOD]`

where `[XYZ]` means the area of triangle XYZ. This is the area test in Léon Anne's theorem: for a quadrilateral that is not a parallelogram, the points whose four triangle areas balance in this way form exactly Newton's line. Since O passes the test, O is on the line.

## What this applet is not, and what it keeps

Newton's Conics is a different page: it builds a conic from two rotating pencils of lines and never draws an inscribed circle or a midpoint line. This page's theorem is about tangential quadrilaterals instead. The live cut-the-knot page still prints the proof but no longer embeds the Java applet; the Wayback capture from 11 May 2008 does (`code="NewtonTheorem"`, `archive=NewtonTheorem.zip`). The port keeps the applet's circle, angles and four tangents, including the small quirk that its random angle for D is computed and then discarded. The page's claim needs the circle to be inside the shape: drag a blue dot past its neighbour and the sides cross, so the centre is still on the drawn line but the equal-side and equal-area claims no longer apply. For a parallelogram the two midpoint dots coincide at the centre, so there is no single Newton line.

:::tip
Drag two neighbouring blue dots close together and watch the far corner race away: the red centre still sits on the red line. Then press Reset diagram to return to the applet's first picture.
:::
