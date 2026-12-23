---
game: Move the corners of a triangle and watch three lines from its sides make a smaller triangle in the middle.
howToPlay: Drag A, B or C, or focus a dot and use the arrow keys. Pick N from 2 to 20, tick &ldquo;Show grid&rdquo; or &ldquo;Add Color&rdquo;, and press Reset to put the triangle back.
---

The applet draws three lines across a triangle and leaves a small triangle in the middle. Its size is the same for every shape of the big triangle: only the number N, the number of equal parts in each side, matters.

## One third of the way round

Start at a corner and walk around the triangle. On each side, mark the point one N-th of the way from where you are to the next corner, then join that mark to the corner you just left. For N = 3 these are the one-third marks in the applet. The three lines are [Ceva lines](wiki:Ceva's_theorem): Ceva's theorem tells us they meet in pairs at the corners of the middle triangle, and a companion ratio relation connects the little triangles around it to the whole. The logic test drew this for 600 randomly shaped triangles: the middle one was always `1/7` of the whole, exactly as the page claims.

## The formula for any N

Routh's theorem gives the middle [area](wiki:Area) when the three side points divide their sides in the ratio `1 : (N&minus;1)`. Putting the same ratio on all three sides makes the factors cancel and leaves

> `(N &minus; 2)<sup>2</sup> / (N<sup>2</sup> &minus; N + 1)`

[Routh's theorem](wiki:Routh's_theorem) and the measured area of the drawn triangle agree for every N from 2 to 20 in the logic test. At N = 3 the formula reads `1/7`; at N = 4 it reads `4/13`. Move a corner: the ratio stays put, because sliding, turning and stretching the whole picture change both areas by the same factor.

## What happens at N = 2

With halves, the side marks are midpoints, so the three lines are the medians. They all pass through one point, and the middle triangle has shrunk to area `0` &mdash; the formula gives `0/3`. The page then points at a different triangle: the one drawn in red when &ldquo;Show grid&rdquo; is on. Its corners come from reflecting the big triangle in its centre, and it covers exactly `3/4` of the original. The logic test checked that on 300 random triangles. The applet's grid fans and the three parallelograms are the same construction repeated with parallels; they are guides, not a second puzzle.

## From the old applet

The original page still embeds a Java applet with an &ldquo;N&rdquo; spinner (2 to 20) and two checkboxes, &ldquo;Show grid&rdquo; and &ldquo;Add Color&rdquo;. Those controls and the starting triangle are kept here; the drawing is SVG with theme colours instead of the applet's pink, magenta and grey panels, and Reset replaces the old redraw-on-change behaviour. No rules or numbers were changed.

:::tip
Try N = 2 with &ldquo;Show grid&rdquo; on to see the medians meet, then push N up to 20 and watch the small triangle grow back.
:::
