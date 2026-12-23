---
game: Play with a drawing of a box inside a box that looks solid, until you find the spot where it cannot be real.
howToPlay: Slide the sliders to turn and stretch the box, and tick the box to see the drawing joined up honestly.
---

Josef Albers's *Structural Constellation* (1953&ndash;58) looks like a stack of boxes, yet no solid object could have this outline. Every line on the screen is easy to explain. What is impossible is the way they are joined.

## Three directions only

The drawing is an oblique picture of a box. Starting at the corner B, one edge goes left and down at the angle of the first slider, one goes right and down at the angle of the second, and the third goes straight down. Each slider multiplies the length of its edge by a percentage. The other corners are found by adding these steps, so opposite sides of every face are equal and parallel: each face is a [parallelogram](wiki:Parallelogram). The logic test confirmed that every outline segment runs along one of the three directions.

## Two views in one figure

The page compares it to the [Necker cube](wiki:Necker_cube) and an ambiguous staircase, where the eye may see the same lines in either of two ways. Albers makes the eye use both at once. The applet decides which extra lines to show with three tests of whether one corner falls inside a quadrilateral (a point-in-polygon test), so as you drag a slider whole groups of lines switch on and off together. The tick box is the applet's own &ldquo;Truthful&rdquo; switch (the applet gives it no label). It changes just two segments: unticked, they run the whole length of the long edge; ticked, they stop partway, at the inner box. The logic test confirmed that this is the only difference between the two drawings.

## What the page says, checked

Albers lived 1888&ndash;1976 and Escher 1898&ndash;1972, as the page says. An [impossible figure](wiki:Impossible_object) cannot be tested by a program; what can be tested is that every segment is a legal edge of an oblique box, and that is true. The "impossible" part is entirely in how the segments meet. Nothing the page states turned out to be wrong.

:::tip
Try: set the inner box slider to 0 and slowly raise it. Watch which lines vanish and appear, then tick Truthful and see which two lines get shorter.
:::
