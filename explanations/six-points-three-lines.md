---
game: "This is a picture to explore, not a game to win: three lines, a blue dot on each, and three circles that keep meeting at one green dot."
howToPlay: Drag a blue dot along its line, drag a line to slide it, or drag a ring at its end to turn it (or use Tab and the arrow keys). Then try to put the three blue dots in one straight row.
---

Call the lines a₀, a₁, a₂ and the corners where they cross D₀, D₁, D₂ (D₀ is where a₁ meets a₂, and so on). The blue dot A<sub>i</sub> lives on line a<sub>i</sub>. Each circle goes through one corner and the two blue dots on the lines that make that corner: A₁A₂D₀, A₂A₀D₁ and A₀A₁D₂. However you move things, the three circles pass through one common point P.

## Why three circles share a point

This is the [pivot theorem](wiki:Pivot_theorem). Let P be the second point where the circles at D₁ and D₂ cross (the first is A₀). Four points on a circle form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), so the angle between line PA₁ and line a₁ equals the angle between PA₀ and a₀, which in turn equals the angle between PA₂ and a₂, all measured turning the same way. So the line PA₁ meets a₁ at the same angle as PA₂ meets a₂, and that is exactly the condition for P, A₁, A₂ and D₀ to lie on one circle.

## A fourth line, a fourth circle

If A₀, A₁ and A₂ are [collinear](wiki:Collinearity), the line through them is a fourth line, and four lines make four triangles. [Miquel's theorem](wiki:Miquel%27s_theorem) says all four circles around those triangles meet at one point, the Miquel point of the [complete quadrilateral](wiki:Complete_quadrilateral): here the fourth circle, through D₀, D₁ and D₂, joins the other three at P. It works the other way round too, which the original page does not mention: the fourth circle passes through P only when the three blue dots are in a straight line.

## Odd positions

The page's statement assumes the three lines make three corners. Make two lines parallel and one corner runs off to infinity: its circle flattens into the straight line through two blue dots, and the others still meet on it. If all three lines pass through one point, every circle goes through that point and there is no fourth circle. If a blue dot sits on a corner, one circle is no longer fixed by three different points, so it is not drawn.

## How this follows the applet

The starting lines, the way a line slides or turns (the outer tenth of it at each end turns it) and the way a dot rides along are the Java applet's. So is one habit: it draws the fourth circle as soon as the dots are *nearly* in line (within about half a degree), so it can appear while still missing P by a little; the message under the picture says so. A dot dragged far past a line's stored end also jumps back to that end when the line is moved. Changed here: when two lines become parallel the applet left the lost corner at its old place, which is not a corner any more, so it is removed; a line cannot be shrunk to nothing or pushed out of sight; the rings at the ends and the button that lines up the dots are new.

A logic test rebuilds the applet's calculations from its bytecode, compares them over thousands of pictures, and checks both theorems and the converse.

:::tip
Press "Line up the blue dots", then drag one dot a tiny way along its line and watch the dashed circle leave P.
:::
