---
game: This drawing looks like three rings threaded together, but it is really flat strips of paper; there is nothing to win or lose.
howToPlay: Drag the picture or the two coloured dots to turn and tilt it (arrow keys work too; Shift makes bigger steps), and scroll to come closer. Switch transparency On or Off to see how the strips meet.
---

The object looks like three rings that could not be cut from one piece of paper. Yet the original applet builds it out of flat squares only, and the page explains a way to make it with one fold and three cuts. Nothing here is impossible; the trick is in which edges your eyes decide are joined.

## Five flat patches, one square sheet

The applet's variable `NSize` is 24. It lays out five rectangles of unit squares: a 12×12 square and a 6×12 half-square for each arm, plus one 12×12 middle strip. That is `144 + 72 + 144 + 72 + 144 = 576` little squares, split into 288 blue and 288 green. A square at grid position `(i, j)` is blue when `(i + j)` is even and green when it is odd — the same [parity](wiki:Parity_(mathematics)) rule a chessboard uses. The logic test replays all five patches from the bytecode, checks every tile and confirms those counts.

Where a square sits is described by three [coordinates](wiki:Cartesian_coordinate_system): the upright arms lie in the plane `z = 0` and the middle strip in `y = 0`. The applet then scales the whole scene by `0.4`.

## Why three rings appear

One arm is turned 90° clockwise about the crease and the other 90° counterclockwise, exactly the two moves the page tells you to make with the paper. Those turns are the maps `(x, y, z) → (x, z, −y)` and `(x, y, z) → (x, −z, y)`. After them, every tile still lies in one of the three coordinate planes. The test checks all 576 tiles, their shared edges and the contact graph: the left arm, right arm and middle strip meet along whole edges and form one connected sheet. So the page's phrase "three linked pieces of paper" describes three *apparent* loops, not three separate rings floating through each other.

Aided by an [orthographic projection](wiki:Orthographic_projection), the eye has no shadow or occlusion cue to say which flat piece is in front. The picture is an [impossible object](wiki:Impossible_object) only in the drawing: rotate it and the joins become plain again. The test compares this port's projection with an independent matrix product over 5,000 random views and checks that zoom only changes the size, never the joins.

## What the page says, then and now

The [live cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PossibleImpossible.shtml) no longer embeds the Java applet: it shows a GeoGebra model instead. An [archived 2009 capture](https://web.archive.org/web/20090817230827/http://www.cut-the-knot.org/Curriculum/Geometry/PossibleImpossible.shtml) does embed `code="PossibleImpossible"`, and the rules and "Do It Yourself" text come from those two versions. The old text said the object moved away when the Alt key was held; the current text says to use the mouse wheel. This port keeps the applet's construction and follows the current page's wheel instruction, with buttons for keyboard users. The old text also has the typos "grease" and "but the light lines", corrected to "crease" and "indicated by the light lines" on the current page.

The applet's "Set transparent" radio starts at Off, as here; On sets a 0.5 blend. Its page passes lowercase `fcolor` and `bcolor` parameters while the code asks for uppercase ones, so the panel falls back to black on light grey — a harmless quirk we keep only in spirit by using the site's own theme colours. The page makes no numerical claim beyond "one fold, three cuts" and the two 90° turns; those instructions are checked against the applet's scene graph rather than treated as a formula. There is no claim here that the object is a physical impossibility, and the test confirms it is not.

:::tip
Try turning until the middle strip seems to pass through an upright arm, then switch transparency On and drag the paper: the "crossing" is only an edge shared by two flat patches.
:::
