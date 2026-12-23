---
game: "This is a picture to explore, not a game to win: three coloured circles change as you move the four dots."
howToPlay: Drag A, B, C or P, or focus a dot and press the arrow keys (Shift for bigger steps). Press the Show buttons to add labels and guide lines, and press Reset to start again.
---

This picture illustrates a theorem of Quang Tuan Bui. The original [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ReflectionInPedal.shtml) still embeds the Java applet this port follows. Nothing has to be won: drag a dot and see what refuses to change.

## Building the three circles

Drop perpendiculars from P to the three sides. Their feet Pa, Pb, Pc form the [pedal triangle](wiki:Pedal_triangle) of P. Reflect B in Pc and C in Pb; the circle through A and those two new points is called (O<sub>a</sub>). The circles (O<sub>b</sub>) and (O<sub>c</sub>) are built in the same way from the other vertices. The page says all three are congruent, and the logic test measured this at 798 positions: each radius equalled OP to within 1.3 × 10<sup>−12</sup> of the picture's scale.

## Why the radii agree

Let O be the centre of the [circumcircle](wiki:Circumscribed_circle) of ABC, and let O(P) be the circle centred at O through P. If A′ is the midpoint of AP, then (O<sub>a</sub>) is exactly the [reflection](wiki:Reflection_(mathematics)) of O(P) in A′. A reflection keeps distances, so the radius of (O<sub>a</sub>) is `OP`; the same holds at B′ and C′. The test checked each mirror centre `A + P − O` (and its siblings) over the same 798 positions, with no exception.

The page also notes that this recovers two older facts by putting P at special places. Its [incenter](wiki:Incenter) claim about [angle bisectors](wiki:Angle_bisector) was checked on 249 computed triangles: reflecting B first in IC and then in IA gives the same point as reflecting B in the line through I and its pedal point I<sub>c</sub>. No claim on the page failed.

## Rectangles inside the picture

Let M<sub>a</sub> be the midpoint of BC and A<sub>p</sub> the reflection of Pa in M<sub>a</sub>. Put `X = P + A<sub>p</sub> − Pa`; then P, Pa, A<sub>p</sub>, X are the corners of a rectangle, and X lies on O(P). The line OM<sub>a</sub> is its midline: O lies on the perpendicular bisector of BC, and that is exactly the line through the rectangle's centre parallel to PPa. The test confirmed the rectangle, the midline and the placement of X, Y, Z on O(P) at 805 positions, including points of P outside the triangle.

Press Show rectangles to see those three rectangles. The applet prints a letter by every auxiliary dot; this port keeps just the letters that carry the argument so they stay readable on a phone, while all the dots and lines remain. Two honest limits come from the applet: when two of a circle's defining points coincide it keeps the last circle instead of drawing a new one, and it drops a perpendicular foot onto the side *line*, not only the side segment. The theorem's equal radii held wherever all three circles were defined.

:::tip
Drag P onto the circumcircle, then drag one vertex until the triangle is long and thin: watch the equal radii survive both moves.
:::
