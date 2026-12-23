---
game: A shape turns behind coloured covers with a small gap, and your eyes play a trick on you; there is nothing to win.
howToPlay: Pick the covers and the turning shape, then move the sliders. Press Pause or Step, or drag the dot on the circle, to look closely.
---

Four red squares cover a green square that keeps turning. Only a small cross-shaped opening is left, and the square seems to grow, shrink and grow again. The cut-the-knot page calls Heaver an [optical illusion](wiki:Optical_illusion): its exact claim is that "the square periodically expands and then shrinks and then expands again". What is actually true is a little stranger.

## The square never changes size

The applet draws four vertices and turns them 200 times around the centre, one step per repaint. The turn at step `I` is `2&pi;I / 200`, applied as `x' = cx + cos(t)(x-cx) - sin(t)(y-cy)` and `y' = cy + sin(t)(x-cx) + cos(t)(y-cy)`. A [rotation](wiki:Rotation_(mathematics)) keeps every vertex the same distance from the centre. The logic test checked all five turning shapes on all 200 steps: not one radius changes. So the square does not really expand or shrink at all.

## Why it looks as though it does

The four covers leave two thin strips crossing at the middle. The first slider is `v` and the opening is `hole = 2v + 3` pixels wide, from 3 to 163. A corner seen through a narrow window looks like the whole shape: when the square is across the window the visible height is about 94 pixels, and a quarter of the way through the turn it is about 133 pixels. The test measured that visible height on every one of the 200 steps and found it returns exactly to the same value every 50 steps. The page's claim is right about what you see, and wrong only if you read it as a change in the shape itself.

## Six triangles, five triangles, a star

The panel also offers covers of 4, 5 or 6 triangles and turning triangles, pentagons, hexagons and stars. With six covers, their outer corners are equally spaced around a circle a sixth of a turn apart: they really do form a [hexagon](wiki:Hexagon), as the page says. Five covers give five triangles around the centre. When the covers and the turning shape have different numbers of corners the opening no longer fits the motion, which is why the page says the effect is "very different".

## The three sliders and one small quirk

The opening slider sets `hole = 2v + 3`; the next one sets the pause between frames, initially 40 milliseconds; the last sets the covers' opacity, initially fully opaque. The Java applet uses that last scrollbar as the alpha of a red colour, so it fades the covers rather than changing their red amount. We kept that behaviour. Unlike the Java panel, this page also has Pause, Step and a draggable dot so you can stop the illusion and inspect a single frame — the geometry and options are unchanged. The logic test compared the port with a second transcription of the applet's own construction over 19,440 configurations on two canvas sizes and found no differences.

:::tip
Try six triangle covers with a turning triangle, then switch the turning shape to a star: same covers, completely different trick.
:::
