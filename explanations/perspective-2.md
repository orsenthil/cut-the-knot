---
game: Two identical cartoon figures stand in a drawn room, yet the far one looks smaller; there is nothing to win or lose.
howToPlay: Drag a figure, or focus it and press the arrow keys (Shift for bigger steps). Move the sliders to reshape the room, then press Reset to start over.
---

The surprise is that nothing in the drawing shrinks either figure. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Perspective2.shtml) still embeds the Perspective2 Java applet (checked November 2026) and says only that same-size objects may look different on a perspective drawing; it gives no formula or number to prove. This port keeps the applet's two pictures at exactly 109 by 148 board units and redraws its room from the original seven sliders.

## Same pixels, different apparent size

The page calls this a version of the [Ponzo illusion](wiki:Ponzo_illusion), a kind of [optical illusion](wiki:Optical_illusion). Light from an object spreads out, so a distant object of a given size makes a smaller angle at the eye; a [perspective](wiki:Perspective_(graphical)) drawing copies those converging directions. The brain reads the drawn room as depth and judges the far picture as physically larger, even though the two images on the page are pixel-for-pixel the same. The logic test checked this at every slider setting, including the extremes: neither figure is ever resized.

## How the applet builds the room

On a 360 by 460 canvas the small far wall is `w = trunc(360 &times; RelSize / 100)`, `h = trunc(460 &times; RelSize / 100)`, placed at `x = trunc((360 &minus; w) &times; XPos / 100)`, `y = trunc((460 &minus; h) &times; YPos / 100)`. Java's integer division truncates, so `46/11 = 4`, never `4.18`. Straight spokes run from that rectangle to the canvas edges; curved-depth rays are found by intersecting those spokes with near-vertical lines whose spacing is multiplied by `0.85` on the walls and `0.9` on the floor and ceiling. Those geometric steps crowd the rays towards a [vanishing point](wiki:Vanishing_point), which is what makes the room look deep. The logic test transcribed all four draw methods a second time and compared every line over 8,640 slider combinations and 4,000 random rooms.

## Faithful oddities

There is no formula on the page to correct, but the applet's own knobs can break the informal wording: `RelSize` reaches 110, so the "far" wall can be drawn larger than the whole canvas, and the far picture can sit partly off the board. The two wall methods also emit the same integer spokes twice, and the first pair of spokes is drawn a pixel high. When two lines are nearly parallel, `GeoSDoub.Intersect` returns NaN for `|det| &lt; 1`; the port drops those lines instead of drawing a point at infinity. The original has no Reset button, so this one simply restores the opening knobs and figure positions without changing the rules.

:::tip
Try pushing Wall size to 110 and Wall sideways to 0: the far wall becomes bigger than the screen, yet the two figures stay the same size. Then put the two figures side by side and watch the illusion disappear.
:::
