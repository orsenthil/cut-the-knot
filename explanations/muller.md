---
game: Two bars of the very same length sit one above the other, but one of them looks longer.
howToPlay: Move the sliders to change the little lines at the ends of the bars, then tick the box to check with the guide lines.
---

This is the [M&uuml;ller-Lyer illusion](wiki:M%C3%BCller-Lyer_illusion). The original page says only that, depending on the orientation of the arrowheads, a segment may look shorter or longer. What the picture hides is that the two bars are the same length, and a measurement shows it.

## The bars are equal by construction

The applet draws each bar as a rectangle of width `2L% of the canvas` and height `2W + 1`, starting at the same left edge. Both rectangles come from one formula, so the two lengths cannot differ. The logic test confirms this for every value of Length and Thickness, and also that the bar in the picture is the bar the guide lines mark.

## Only the slant changes

Each end carries two strokes, one rising from the bar's top edge and one falling from its bottom edge. A stroke is the vector `(A, H)`: it runs `H` pixels away from the bar while moving `A` pixels sideways. The eight strokes are the same drawing call, and the bottom bar's strokes are the top bar's with the sign of `A` reversed. With `A = 0` the strokes are upright, the two bars look alike, and the illusion goes away. With a negative `A` the roles swap and the top bar looks longer.

## What changes is the whole figure

Measure the width of each bar together with its strokes. For `A &gt; 0` the arrowheads stay within the bar's ends, so the top figure is exactly as wide as its bar. The tails stick out by `A` on each side, so the bottom figure is `2A` wider. The test checks this for every `A` from 0 to 80 and three stroke widths. Many explanations of the illusion say the eye compares these whole figures instead of the bars; the sliders let you see how the effect changes as the figure's width changes.

Which explanation is right is still debated, so this page does not claim one. One note on the page against the applet: the applet draws its strokes one pixel wide until a slider is first touched, although the Stroke width slider already shows 5. Here the picture starts at 5 so that slider and picture agree.

:::tip
Try this: set Slant to 0, then slide it slowly up. At what slant do you first feel the lower bar growing? Then slide it below 0, and tick the guide lines at any time to check.
:::
