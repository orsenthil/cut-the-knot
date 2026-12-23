---
game: A triangle and a line sit on the board, and three new lines always meet at one spot; watch what happens when you move the pieces.
howToPlay: Drag a blue dot, the triangle or the line with a mouse or finger, or focus one and use the arrow keys. Tick the boxes to show or hide the helper lines, and press Reset to start again.
---

Move the triangle or the line and the three green lines keep landing on the same spot. That spot has a name, and there is a short reason why it cannot wander.

## Two rounds of perpendiculars

Drop [perpendiculars](wiki:Perpendicular) from A, B and C onto the line m; their feet are a, b and c. Now drop perpendiculars from a onto BC, from b onto AC and from c onto AB. The article claims these three new lines always pass through one point, called the [orthopole](wiki:Orthopole) of the triangle and the line. The logic test checks 240 different drawings: the largest gap between the three crossings is under a millionth of a triangle side.

## Three ratios that cancel

Let D be the point where the perpendicular from A to m meets BC. Because the triangles ACD and bPa have [pairwise perpendicular sides](wiki:Similar_triangles), they are similar, so `AD/CD = ab/Pa`. The same idea with ABD and cQa gives `BD/AD = Qa/ac`, and the parallel feet on m give `CD/BD = ac/ab`. Multiplying all three makes every length cancel: `1 = Qa/Pa`, so `Pa = Qa`. Both P and Q sit on the line through a perpendicular to BC, so they are the same point. The test checks all three formulas and the conclusion numerically.

## What the original applet draws

The Java applet intersects the green lines in pairs and marks the barycentre of the three crossings, rounded to whole pixels; when the lines really concur, that is the same point. It also keeps a tiny quirk of its foot routine: if a foot lies within `sqrt(0.1)` of the start of a side, it snaps back to that point. This port keeps both behaviours. Darij Grinberg gave a shorter proof using [Carnot's theorem](wiki:Carnot%27s_theorem); the check here follows the article's ratio proof instead.

:::tip
Tick the crossings, drag the line until it lies almost along a side, and watch the three yellow crossings split apart and come back together.
:::
