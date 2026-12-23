---
game: "This is a drawing, not a game: three circles made from where a line crosses a triangle always have their centers on one straight line."
howToPlay: "Drag a corner of the triangle or the line: its ends turn it and its middle slides it. Focus a dot and use the arrow keys instead, and tick the boxes to show perpendiculars, circles and names."
---

Take any triangle and draw any line across it. The line meets the three sides at P, Q and R. From each of those points, drop perpendiculars to all three sides; each set of three feet lies on a circle. The surprise is that the three circles are tied together: their centers lie on one line, and when the circles overlap they overlap in the same two places.

## Three points, three circles

P is where the line meets side BC, Q where it meets CA and R where it meets AB. Drop perpendiculars from P to the three sides, and the three feet form a [pedal triangle](wiki:Pedal_triangle); the circle through its feet is P's pedal circle. Do the same for Q and R. The old applet builds the same three circles: it uses each crossing point itself on the side it already lies on, and the perpendicular foot on each of the other two sides.

## The line need not go through the center

Griffiths' own theorem says that if a point moves along a line through the triangle's [circumcenter](wiki:Circumcenter), its pedal circle always passes through one fixed point on the [nine-point circle](wiki:Nine-point_circle). Hubert Shutrick noticed more: for the three places where such a line cuts the sides, the pedal circles share a second point too, so their centers line up. He then found that the line does *not* have to pass through the circumcenter at all. The page has a typo saying it "does need" to; the rest of the page, the applet and the logic test agree that it does not. The green line in the picture is found from the three circle centers, and the two purple dots are the circles' common points.

## What coaxal means

Circles whose centers are [collinear](wiki:Collinearity) and whose pairs share the same [radical axis](wiki:Radical_axis) are called coaxal. Here, whenever two of the pedal circles really meet, both meeting points lie on the third circle as well. Sometimes one circle sits completely inside another: then there are no real common points to draw, but the three centers are still on one line. The logic test checks this on more than a hundred generated triangles and transversals, including the applet's own default line.

## How this differs from its siblings

The Griffiths applet keeps one triangle and puts its line through the circumcenter. FourGriffiths puts four points on one circle, sends the line through that circle's center and lines up four Griffiths points. This applet keeps one triangle but frees the line: move it away from the circumcenter and the common point generally leaves the nine-point circle, while the centers still fall into a line. Put the line back through the circumcenter and that point returns to the nine-point circle, which the logic test confirms exactly. The old applet rotates the line when you drag near an end and slides it when you drag the middle; this port gives the middle its own handle so a keyboard can slide it too. The page embeds the applet twice, once with names off and once with names on; here names start on. Its still wider claim about a crossing line and three concurrent cevians is proved elsewhere; this drawing only shows the three pedal circles.

:::tip
Try sliding the line with its middle handle, then rotating it with an end handle: watch the green line of centers tilt while the two purple common points move along it.
:::
