---
game: "This is a picture, not a game: a four-sided shape keeps three equal sides, and something special happens when the two diagonal pieces AE and BE match."
howToPlay: "Drag the corners A, B, C or D, or focus a corner and use the arrow keys (hold Shift for bigger steps). Tick \"names\" or \"premise\" to see the labels or the equal-side marks; press Reset to start over."
---

The live cut-the-knot page still embeds this Java applet (with a "browser is not set to run Java applets" fallback) and prints its whole explanation with two diagrams, so the rules below are the original ones. Only the drawing changed: the site uses SVG instead of AWT, at the applet's own suggested 400 by 250 size. This is an illustration, not a game: there is no win or loss, just a moment to find.

## Keeping three sides equal

Fix a [quadrilateral](wiki:Quadrilateral) ABCD with `BC = CD = AD`. When you drag A or C, the port throws two [circles](wiki:Circle) of radius BC around A and C: their crossing on the far side of AC from B becomes the new D. Dragging B or D does the same with the roles swapped to replace C. That is the applet's FixCD, including its one-unit tie-break and its habit of keeping the old corner when the two circles cannot meet.

## The crossing of the diagonals

E is where diagonals AC and BD cross. The applet calls the picture "finished" when `|AE &minus; BE| &lt; 1` drawing unit, a tolerance of one pixel rather than exact equality. The page notes that there are plenty of [isosceles trapezoids](wiki:Trapezoid) with AE = BE: there, symmetry also gives CE = DE, so the equal diagonal pieces are no surprise.

## Where the 60 degrees come from

Put E at the origin, with A at distance `a` on one diagonal ray, B at distance `a` on the other (that is AE = BE), C at `c` and D at `d`, and let `&phi;` be the angle AED. The side equations give `(d &minus; c)(d + c &minus; 2a cos &phi;) = 0` and `a &minus; c = 2d cos &phi;`. If `d = c` we are in the trapezoid case. Otherwise both conditions force `(a + d)(1 &minus; 2 cos &phi;) = 0`, so `cos &phi; = 1/2` and `&phi; = 60&deg;`. The logic test checks this over a whole grid of non-trapezoid shapes and finds no exception.

## The equilic conclusion

Once `&phi; = 60&deg;`, the [exterior angle theorem](wiki:Exterior_angle_theorem) gives `&ang;ABC + &ang;BAD = 120&deg;`, so the lines BC and AD meet at 60&deg;: that is what the page calls an equilic quadrilateral. The test also builds the isosceles-trapezoid family and confirms that there CE = DE and the angle at E takes many values other than 60&deg; &mdash; the page's "invariantly 60" is true only with its stated condition CE &ne; DE, so that qualification matters rather than being a harmless aside. Nearly parallel diagonals make the applet's own intersection return a non-number; the port then keeps the last safe picture.

:::tip
Try to finish at the 60&deg; moment, then tick "premise" to see the three equal sides and "names" to label E.
:::
