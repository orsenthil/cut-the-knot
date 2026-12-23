---
whatItShows: "An optical illusion: nests of straight slanted lines that seem to shimmer and wobble as your eyes move."
howToPlay: "Move the sliders to change the pattern, and tick \"Square outlines\" to lay thin squares over it. Then move your eyes or your head and watch."
---

Every line in this picture is perfectly straight, and within one square they are perfectly parallel. Yet the picture shimmers when you move your eyes, and the square outlines look tilted. Both are [optical illusions](wiki:Optical_illusion), and both are made of ordinary geometry.

## Nested squares of stripes

The applet draws `Squares` squares, one inside the other, all centred on the same point. Square number `i`, counting from the outside, has `n = Squares - i × Shrink` stripes across, so its side is `n × (2 × Thickness + 1 + Spacing) + Thickness + 1`. Inside it the stripes run at 45°: each stripe is a band of `Thickness` lines, then an empty gap of `Spacing`, so the pattern repeats every `2 × Thickness + 1 + Spacing` units. Even squares stripe along one diagonal and odd squares along the other, so each square crosses its neighbour at a right angle.

## Why it shimmers

A field of fine parallel lines is a [moiré pattern](wiki:Moiré_pattern) waiting to happen: when a periodic pattern is sampled unevenly, the eye sees a coarser pattern that was never drawn - broad bands that slide as the sampling moves. Your retina is the second pattern: its light-sensitive cells sit on a grid of their own, so stripes close to that grid's spacing are sampled unevenly, and when you move your eyes the false bands move with them. The effect is strongest when `Spacing` is small and the stripes are fine. It is also why the page calls the pattern "wavery": the stripe direction flips from square to square, so the false bands flip direction too.

## The squares and Zöllner

Ticking `Square outlines` adds a thin rectangle inside each square. Where a 45° stripe crosses a horizontal or vertical edge, the eye tends to overestimate the acute angle, so the edges appear to tilt - the [Zöllner illusion](wiki:Zöllner_illusion). It is a trick of perception, and the logic test is honest about what it can check: the edges really are horizontal and vertical, every stripe really is at exactly 45°, and ticking the box really does add only the outlines. Whether you see the tilt or the shimmer is for your eye to decide - no test can settle that.

## What the controls do

`Squares` is how many squares are stacked; `Thickness` is how many lines each stripe is made of; `Spacing` is the empty gap between stripes; `Shrink` is how many stripes fewer each inner square has, so how fast the stack shrinks. `Outline` is how many lines each side of the square outlines is drawn with, and it only wakes up when `Square outlines` is ticked. The applet's own scrollbars stop one step short of their declared maximum (an old AWT habit of counting the thumb's width); the sliders here use the full range.

The applet is called *Simmer*, but the page that embeds it is [Shimmer illusion](https://www.cut-the-knot.org/Curriculum/Geometry/Shimmer.shtml) - which is why the port's manifest entry, matching applets to pages by name, had no page address for it until it was found by hand.

:::tip
Try `Spacing` 0 with `Thickness` 1: the stripes merge into solid blocks and the pattern nearly vanishes. Then tick the outlines and watch the edges.
:::
