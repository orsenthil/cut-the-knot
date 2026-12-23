---
game: "This is a picture to explore: upright lines hang along a wave, and some of them seem longer than others."
howToPlay: Guess which line is longest, then move the three sliders and watch what changes.
---

The lines at the crest and the trough of the wave seem tall, and the ones on the way down seem stubby. Yet the computer draws them all with the same length. This [optical illusion](wiki:Optical_illusion) goes under the name of Day's sine illusion.

## Every line is the same

The picture is 500 units wide and 330 high. Call half the height `H = 165`, half a line `a = H × length / 100`, the margin `b = H × margin / 100`, and let `c = H − a − b`. The line standing at distance `x` from the left starts and ends at

> `top = round(c × (1 − sin(2πx / 497)) + b)`
> `bottom = round(top + 2a)`

Because `top` is already a whole number, `bottom − top = round(2a)`, with no `x` in it. The two ends of the lines trace the same [sine wave](wiki:Sine_wave), one copy shifted straight down from the other. So the original page is right that all the vertical lines are exactly the same length: the logic test draws all 387,638 slider settings and finds no exception among the lines as drawn.

It is not true of what you can *see* at every setting. When `2 × length + margin` is more than 200, the lines can be longer than the room left for them and run off the picture. With both of those sliders at 100, every line is 330 units long, but the visible parts go from 165 to 330.

## Why your eye disagrees

The usual explanation is that the eye judges the thickness of the wavy band *across* the band, not straight up and down. Where the wave has [slope](wiki:Slope) `m`, its two edges run side by side, and the distance between them at right angles is

> `L / √(1 + m²) = L × cos θ`

where `L` is the length of a line and `θ` is the tilt of the wave. At the crest and trough `θ = 0`, so the band is a full `L` thick. On the steepest part of the opening picture it is only about 51% of `L`. That is why the lines appear longer where the wave is flatter, as the page says. How a thing looks cannot be proved by a program; what the test confirms is the geometry: the band really is thickest at the crest and the trough. (The slope formula compares the two tangent lines; because the edges curve, the true shortest gap differs a little from it, but is still well under `L` on the slopes.)

## Taming the wave

The line length slider is a percentage of the picture's height, and the margin a percentage of half of it. The wave's swing is `c = 165 × (1 − (length + margin) / 100)`. When the two add up to 100 the wave is flat, the band is equally thick everywhere, and the illusion is gone. Beyond 100 the swing turns negative and the wave stands on its head, with the illusion intact. Spacing only changes how many lines are drawn: 497 at spacing 1, which fills the band solid, down to 14 at spacing 38.

## Compared with the applet

The drawing rule, the opening values (10, 10 and 5) and the three ranges are the applet's. Its three scrollbars had no names or numbers; here they have both. The Reset button and the line of text under the picture are new. The test compares the drawing, line by line, with a second copy of the applet's own drawing method at every slider setting.

:::tip
Set the line length to 20 and the margin to 20 and decide how much longer the crest lines look. Then slide the margin up to 80 and watch the same lines lie down in a level band.
:::
