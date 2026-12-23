---
game: Move the three corners of a triangle and watch its name change. There is nothing to win or lose.
howToPlay: Drag a corner, or click it and use the arrow keys (hold Shift to go faster). Try to make it equal-sided, or square-cornered, using the lines that appear.
---

Every triangle gets two names: one from its sides and one from its angles. Dragging a corner shows that the two names are not independent. Some pairs of names can never go together.

## Seven kinds, not nine

By sides a triangle is [scalene](wiki:Scalene_triangle) (all different), [isosceles](wiki:Isosceles_triangle) (two equal) or [equilateral](wiki:Equilateral_triangle) (three equal). By angles it is acute, right or obtuse. That makes nine pairs, but only seven occur: an equilateral triangle is always acute, so "equilateral and right" and "equilateral and obtuse" are impossible, while scalene and isosceles can each be acute, right or obtuse (isosceles right is the half of a square). We checked this exactly on every triangle whose side lengths are whole numbers up to 60 and, to include the half-square with sides 1, 1 and &radic;2, on every triangle whose *squared* sides are whole numbers up to 150. Exactly these seven kinds appear.

## Equal sides, equal angles

The page cites Euclid I.5 and I.6: in an isosceles triangle the angles opposite the equal sides are equal, and, conversely, equal angles sit opposite equal sides. That is why the applet marks the two *base angles* together with the two equal sides. It follows that "equilateral" and "equiangular" mean the same thing for a triangle, which is why the second name is seldom used. All of this held for every integer triangle tried, as did the claim that a scalene triangle has three different angles. For four sides the equivalence is false: a rhombus has four equal sides but its angles need not be equal, and a rectangle has four equal angles but its sides need not be.

## Angles add up to 180&deg;

In the flat (Euclidean) plane the three angles of a triangle sum to `180&deg;`, so at most one of them can be right or obtuse (checked on all the integer triangles too). The angle opposite the longest side `c` decides the angle name: `a&sup2; + b&sup2; = c&sup2;` means right ([Pythagorean theorem](wiki:Pythagorean_theorem) and its converse), `a&sup2; + b&sup2; &lt; c&sup2;` obtuse, and `a&sup2; + b&sup2; &gt; c&sup2;` acute. The guide lines for the corner you last touched show the two ways to hit a name exactly: stand on a solid line (a perpendicular to the opposite side at one of its ends) for a right angle there, or on the dashed line (the [perpendicular bisector](wiki:Bisection) of the opposite side) for an isosceles triangle.

## How the applet measures

The applet works in screen units and is forgiving: two sides count as equal when they differ by less than 1 unit, and an angle counts as right when it is within about 0.6&deg; of `90&deg;`. So the board can call a nearly equal-sided triangle "equilateral". On the page's own claims the applet and the mathematics agree; the tolerances only decide what happens a hair away from the exact case.

:::tip
Try this: move C along the dashed line until the name says Isosceles, then slide it up and down. When does it become Equilateral? When does it become Right?
:::
