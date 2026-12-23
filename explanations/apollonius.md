---
whatItShows: Three circles you can change, and every circle that touches all three.
howToPlay: "Drag a circle's middle dot to move it, or its edge dot to make it bigger or smaller. With the keyboard, focus a dot and use the arrow keys."
---

Three circles sit on the page. Move them and coloured circles appear, each one touching all three. This is the oldest famous circle puzzle: the [Problem of Apollonius](wiki:Problem_of_Apollonius).

## Eight ways to touch

A new circle can touch a given one from the outside or from inside it. Write `+1` for one choice and `&minus;1` for the other. There are three given circles, so there are `2 &times; 2 &times; 2 = 8` choices of signs. Each choice can give up to two circles, but the applet draws one for each choice, at most eight in all. The logic test checked over 1,500 arrangements: eight really happen, and fewer happen too.

## Turning the puzzle into algebra

If the wanted circle has centre `(x, y)`, radius `r` and sign `s<sub>i</sub>` for circle `i`, touching means `(x &minus; x<sub>i</sub>)<sup>2</sup> + (y &minus; y<sub>i</sub>)<sup>2</sup> = (r &minus; s<sub>i</sub>r<sub>i</sub>)<sup>2</sup>`. Subtracting one equation from the other two cancels the `r<sup>2</sup>` terms and leaves two straight-line equations: `x = v r + G` and `y = w r + I`. Put those back into the first equation and you get one quadratic in `r`.

A quadratic is solved with square roots, which is why the answer can be built with a [straightedge and compass](wiki:Straightedge_and_compass_construction). The applet uses exactly this algebra; the test compares its arithmetic instruction by instruction with the port's core.

## When the count changes

A negative number under the square root means no circle for that choice of signs. Three [concentric](wiki:Concentric_objects) circles have no answer at all: the two straight-line equations cannot be separated. Make the three circles almost points and all eight answers crowd around their [circumcircle](wiki:Circumcircle). One of the eight can also be enormous, so most of it lies outside the board.

The original page notes that if three circles all touch at one point there are infinitely many answers, and that lines and points can be treated as circles too. This applet draws only proper circles and cannot show an infinity of them; that is its choice, not a claim about the puzzle.

:::tip
Try shrinking all three circles until they look like dots. How many coloured circles can you still tell apart?
:::
