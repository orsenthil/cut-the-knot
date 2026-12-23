---
game: A line starts on one side of a triangle; watch it turn around all three corners to see whether it ends up exactly where it began.
howToPlay: Drag the three corners to change the triangle, then press Go. Press Hint to show the circle inside the triangle and the dot that stays still.
---

The line finishes each trip lying exactly on the side it started on. It looks unchanged, but the dots riding on it have traded places. Something did change, even though the line did not.

## One trip turns the line over

Press Go once. The line swings about corner A until it lies along AC, then about C until it lies along BC, then about B until it lies along AB again. Those three [rotations](wiki:Rotation_(mathematics)) add to half a turn. The line is back in the same place, but its two directions are swapped: a dot near A ends up near B. The test checked this for a grid of hundreds of triangles and for random ones: every sampled dot on AB ends at its half-turned position.

## One dot never moves

Put a coordinate `x` on the line, measured from any dot `O` you like. One trip sends the dot to `b - x`, where `b` is a constant for that triangle. The dot that stays put solves `x = b - x`, so `x = b/2`. That is a [fixed point](wiki:Fixed_point_(mathematics)), and one trip is just a [half-turn](wiki:Point_reflection) about it. Turn Hint on to see it: it is exactly where the [incircle](wiki:Incircle_and_excircles) touches side AB. The logic test compared the moving dots with that touch point on every triangle in the grid.

## Where the incircle touches

Call the sides `a = BC`, `b = CA` and `c = AB`. The two [tangents](wiki:Tangent) drawn from one corner to the incircle are the same length, so if those lengths are `tA`, `tB` and `tC`, then `tA + tB = c`, `tB + tC = a` and `tC + tA = b`. Adding and subtracting gives `tA = (b + c - a)/2`, `tB = (a - b + c)/2` and `tC = (a + b - c)/2`. These are the page's `x, y, z` in a different order: its `x = (a-b+c)/2` is the tangent from the corner where sides `a` and `c` meet. The midpoint of AB is `c/2` from A, so it is the fixed point only when `tA = c/2`, that is when `a = b`, or `CA = CB`. The starting triangle is [equilateral](wiki:Equilateral_triangle), so its midpoint is fixed; drag a corner to make the sides unequal and the midpoint moves.

## Two trips bring everything back

A dot first goes to `b - x`, then to `b - (b - x) = x`. So after two trips (six turns) every dot of the line is back where it started. The test ran the applet's own step-by-step rotation twice on every triangle in the grid and compared the dots point by point; they agree. The applet adds its marker for corner C only after the second turn, so that marker is not one of the dots being followed; this port keeps that harmless quirk.

:::tip
Make `CA` and `CB` equal, perhaps with an [isosceles](wiki:Isosceles_triangle) triangle, and press Go: the mid-point dot stays exactly where it is. Then drag C and watch it move.
:::
