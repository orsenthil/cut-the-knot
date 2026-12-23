---
game: "Two squares and a point make a third square. There is nothing to win or lose: it is a picture to explore."
howToPlay: "Drag any blue dot, or focus one and press the arrow keys. Use Reset to put the dots back, and tick \"Show names\" to label the corners."
---

Move any blue dot: the coloured lines change length and direction, yet the outlined fourth shape keeps four equal sides and square corners. That is not a coincidence. The live cut-the-knot page now shows a still picture in place of the applet; the Java version embedded here was checked in the [20 July 2008 archive](https://web.archive.org/web/20080720040000/http://www.cut-the-knot.org/Curriculum/Geometry/DirectlySimilar1.shtml), which carries the same explanation and the `DirectlySimilar1` applet.

## The claim on the page

For two points X and Y, `P + XY` means: start at P and make the same step that takes X to Y. The page says, exactly:

> Given two squares ABCD and A'B'C'D' and a point P, let A<sub>1</sub> = P + AA', B<sub>1</sub> = P + BB', C<sub>1</sub> = P + CC', and D<sub>1</sub> = P + DD'. Then A<sub>1</sub>B<sub>1</sub>C<sub>1</sub>D<sub>1</sub> is a square.

The letters have to be paired in matching order: A with A', B with B', and so on. The logic test checks this statement over 8,100 pairs of squares that give a visible figure, in five positions of P, plus 2,000 randomly generated pairs, and finds no counterexample.

## Why a quarter turn survives subtraction

Write a [square](wiki:Square) as a centre c and one [vector](wiki:Euclidean_vector) d from that centre to a corner. Rotating d by a quarter turn gives the next corner, so the four corners are `c + d`, `c + turn(d)`, `c &minus; d`, `c &minus; turn(d)`. Let the primed square have centre c' and vector e, the unprimed one c and d. Then the page's new corners are

> `P + (c' + e &minus; c &minus; d) = (P + c' &minus; c) + (e &minus; d)`
> `P + (c' + turn(e) &minus; c &minus; turn(d)) = (P + c' &minus; c) + turn(e &minus; d)`

and similarly for the other two. Those four points have exactly the same form as a square: a centre, plus a vector and its quarter [rotation](wiki:Rotation_(mathematics)) repeated. Bogomolny's reference gives the same proof with [complex numbers](wiki:Complex_number), where a quarter turn is multiplication by `i`. The test also checks that each side of the new square is the difference of the two matching sides.

## What the applet drew, and what changed here

The Java canvas had five blue draggable dots: two opposite corners of each square and P. Its `GetSquare` filled in the other two corners by rotating half the diagonal, and it drew four coloured links between matching corners, four coloured links from P, and the new square. This port keeps that arithmetic and that order of drawing. It changes only the presentation: the old canvas never displayed corner names (its `show` flag was read but unused), while here *Show names* is a switch, off at first; the dots are larger and stay inside the frame so they work on a phone; and the colours come from the site's theme. The live page calls this problem 46a from Yaglom and points to [similar figures](wiki:Similarity_(geometry)). The sibling *Directly Similar 2* applet uses two directly similar triangles, completes a third corner from angles, and offers *Show names* and *Show hint* boxes; this one uses only two squares, has no options, and has no win or loss.

## Where the statement needs care

If the two squares are translates of one another &mdash; the same size and direction, only shifted &mdash; then `e &minus; d` is zero and all four new corners land at `P + c' &minus; c`. The page does not mention this: the formula still describes a square of side zero, but there is nothing to see. The test records those 2,025 collapsed cases separately instead of calling them a counterexample. Pairing corners in the opposite order can also fail: the test builds a rhombus with corners `(&minus;1,0), (0,3), (1,0), (0,&minus;3)`, whose sides are equal but whose angles are not right. That is why the correspondence must be a *direct* one.

:::tip
Try dragging A' onto A, then slide P around and watch the new square move without turning.
:::
