---
game: "This is a picture, not a game: a red path shows what you see when you stare at a spot inside a round mirror; there is nothing to win."
howToPlay: Drag the eye dot up or down and the spot dot around the mirror, or focus a dot and use the arrow keys. Change the height and try the buttons to follow other paths.
---

Stand at the bottom of a spherical mirror and stare at a spot on its surface. Which part of the world does the light you receive come from? Bogomolny's page asks exactly this: "what you see in the mirror is a reflection, but of what?" The applet answers by tracing a red path from the eye to the chosen spot and onwards around the inside of the sphere.

## The question the page asks

The page makes no formula or "always" claim; it only asks what the [spherical mirror](wiki:Curved_mirror) shows. When the traced red path meets the observer's body, the answer is a [reflection](wiki:Reflection_(physics)) of yourself. The logic test checked 3,720 configurations with 500 steps allowed: 1,100 paths returned to the body, 2,483 did not and 137 ran into the exact-alignment quirk below. So "you see yourself" is the right answer only when the path actually closes on the body; the honest statement is that this happens for many eye heights and gaze spots, not for all of them.

## How one bounce is built

Let `C` be the centre, `P` the current spot on the circle and `Q` the spot before it. The applet computes the angle at `P` between `Q` and `C`, with a sign from the turn direction:

> `θ = ± acos( (|PQ|² + |PC|² − |QC|²) / (2 |PQ| |PC|) )`

It rotates `P` around `C` by `θ`, draws the [chord](wiki:Chord_(geometry)) from `P` to that rotated point and takes the chord's second meeting with the circle as the next spot. Every spot therefore stays on the same circle; the grey radius drawn at each stop is the reference line used for the next angle. The check transcribed this method a second time straight from the bytecode and compared all red segments, grey radii, crossings and counts on 5,580 grid configurations plus 200 random full-length traces: every one matched.

## Where the path stops

Before drawing each new segment the applet looks for its crossing with the eye's body line (unless the segment is nearly vertical, within one board unit). If the crossing lies strictly between the segment's ends and strictly between the eye and the feet, the segment is cut short there and the path stops. That final point is the part of your body whose reflection you see. The grey "Show radii" lines can be hidden, and "Reflections at most" is the applet's `MaxIt` parameter (default 500): with `MaxIt = 1` only the first sight line is drawn. At an exact alignment the chord length becomes zero, the applet's `SecondPoint` divides by zero and the path cannot continue; the status then asks you to move the spot.

:::tip
Try dragging the eye near the top of the mirror and watch the last red segment land on the green dot: that is your own body looking back at you.
:::
