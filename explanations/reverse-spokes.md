---
game: A wheel of grey slices turns, but its green spokes really stay still; there is nothing to win or lose.
howToPlay: "Press Start or Stop, tick Show dots, and change Pen width, # Spokes and Speed. Drag the two markers, or focus them and use the arrow keys, to follow one spoke and one dot; Reset returns to the first frame."
---

The original page calls this an [optical illusion](wiki:Optical_illusion). The moving thing is a set of grey slices; the spokes you think you see moving never change their angles at all. This port reproduces the applet's drawing formulas exactly and adds two markers you can hold on to while you watch.

## What actually turns

There are `N` sectors. On frame `I`, sector `j` starts at `round(360(I + j)/N)` degrees and spans `round(360/N)` degrees. Each tick adds one to `I`, wrapping back to 0 after `N` ticks, so the grey wheel moves about `360/N` degrees per frame. Spoke `k` always sits at `2&pi;k/N`, and its dot (when shown) at `2R/3` along that same ray, with `R = round(min(width, height)/2 &minus; 50)`. Neither formula contains `I`. That is the [invariant](wiki:Invariant_(mathematics)) behind the trick: the spokes are fixed, so their apparent backwards [rotation](wiki:Rotation) is something your eyes supply.

The logic test compared the sectors, spokes and dots of this core against a second transcription of the applet's own drawing methods for every legal spoke count (4 to 60 by 2) and every frame: 37,816 sector frames, with the spokes and dots identical in all 928 frames. The page says on close inspection the spokes move only a little and then creep back, and that other spokes seem to move even while you watch one. Both are reports of what people see; the bytecode gives the spokes no motion whatsoever, so those sentences cannot be checked as geometric claims. The white dots are fixed with their spokes too.

## The greys that pass by

The applet builds only `N/2` greys, from `25 + trunc(400k/N)` for `k = 0, 1, &hellip;, N/2 &minus; 1`. Sector `j` uses grey `j` for the first half and grey `N &minus; j &minus; 1` for the second, so the tones brighten and then darken around the wheel. As the sectors turn, each fixed spoke sees the whole sequence pass over it, rising to the lightest grey and falling again. The test checked that symmetry and that full sweep for all 29 spoke counts.

The page suggests that thickening the spokes or using more of them weakens the illusion, and that with many spokes they stop appearing to move and merely brighten as dark bands pass. Those last steps are about [contrast](wiki:Contrast_(vision)) and perception, and no amount of pixel checking can prove them. What geometry can confirm is that the controls reach those settings (width 1 to 12, spokes 4 to 60), that the gap between spokes shrinks as `N` grows, and that a grey really does sweep past every spoke. The page's closing thought, that contrast explains the effect, agrees with the drawing: only the grey bands move.

## Speeds and small quirks

The applet's three number spinners run from 1 to 12 (pen width, step 1), 4 to 60 (spokes, step 2) and 5 to 200 (speed, step 5), starting at 1, 20 and 100. Speed is turned into a frame period of `200 &minus; speed` milliseconds, and the animation thread never sleeps less than 1 ms; the Speed spinner is disabled while the wheel runs, just as in the original. At the largest width and 60 spokes the green strokes fill the whole disk, exactly as the applet's pixel widths do. Start and Stop share one button whose original labels were `" Start"` and `" Stop"` (the leading spaces are dropped here).

One faithful rounding quirk: `N &times; round(360/N)` is not always 360, but each sector start is rounded separately, so after `N` frames the picture returns exactly to where it began. The applet's own info string still says "Pythagorean Theorem, Proof #36", a harmless leftover from a sibling applet rather than a claim about this one. The two draggable markers, the Reset button and the spoken status line are additions for players who do not use a mouse; none of them changes the wheel.

:::tip
Set the spokes to 60, tick Show dots, and watch one green dot while the light bands pass: the dot never leaves its spot.
:::
