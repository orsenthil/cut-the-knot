---
game: A shape wobbles behind still shapes that can be made to vanish; there is nothing to win.
howToPlay: Drag the two dots, use the sliders, or press the shape buttons to change the picture. Press Start to watch it move, Stop to hold it, or One step to move once.
---

The surprising thing here is not a theorem but a trick of the eye. The same red shape is drawn on every frame, and the blockers never move. Take the blockers away and the moving pieces stop looking like the corners of one shape.

## The claim, word for word

Bogomolny's page says: <q>When the color of the occluders is that of the background, i.e., when the occluders practically disappear, the object loses its identity and the observer only sees pieces of a few line segments.</q> It adds: <q>In the absence of occluders the line segments appropriate their endpoints so that we do not see them extended to the vertices of a coherent object.</q> The page calls this [motion binding](wiki:Visual_perception). *Loses its identity* and *appropriate their endpoints* describe what a person sees, not what the coordinates do: no formula can measure them, so the check keeps the words verbatim and does not pretend to score them.

This is a different claim from the neighbouring *Occluded Wheel* applet. That one shows a wheel rotating behind a fence that slides sideways and calls the effect Roget's Palisade Illusion. Here the blockers are fixed and the object moves; the page presents this as an adaptation of Gerbino's illusion with the roles reversed.

## What the applet draws

On a 400 by 300 board the radius is `min(400, 300) / 3 = 100`. The rotating [regular polygon](wiki:Regular_polygon) has `n` corners at `C + 100 (cos(&pi;/n + 2&pi;i/n), sin(&pi;/n + 2&pi;i/n))`, for `n = 3, 4, 5, 6`. The triangle alone uses the centre `(9W/16, H/2) = (225, 150)`; the others use `(200, 150)`.

Around every one of those corners the applet puts a regular `m`-gon of radius `Side`, tilted by half a turn, so its first two corners form a chord at distance `Side cos(&pi;/m)` from the centre. It then sets `Inradius = Side cos(&pi;/m) &minus; 5`. On frame `I` of 100, every corner of the red object is shifted by `Inradius (cos&phi;, sin&phi;)`, where `&phi; = 2&pi;I/100`.

## Why the wobble keeps its shape

Every corner gets exactly the same shift, so the whole polygon is *translated*, never turned. All side lengths and angles are unchanged: it is still the same regular polygon, just sliding on a [circle](wiki:Circle) of radius `|Inradius|`. After 100 frames the shift returns to where it began, and after 50 it points the opposite way. Meanwhile the blocker polygons are rebuilt only when a shape or size changes, so their coordinates are identical on all 100 frames.

The logic test compares those coordinates with a second transcription of the bytecode for all 4 rotating shapes, 4 blocker shapes, 81 sizes and 100 frames (129,600 pictures), and checks that the edge lengths and blocker positions never change. Shade 0 makes each blocker's red, green and blue channels exactly the background's; shade 100 gives the applet's `green.darker() = rgb(0, 178, 0)`.

## The controls, and what changed

The three scrollbars become sliders: size 0&ndash;80 (start 40), delay setting 0&ndash;105 (start 60, so `100 &minus; 60 = 40` milliseconds between frames), and shade 0&ndash;105 (start 0, invisible). The two checkbox groups choose the four shapes, using the applet's own field codes 0 square, 1 triangle, 2 hexagon and 3 pentagon. The unused Star checkbox and the unused `hole` field are left out.

**Deviation from the applet:** the canvas is now SVG, the background colour comes from the site's light or dark theme instead of a fixed white, a dotted guide and two focusable dots stand in for dragging the picture, and Stop or One step can hold a frame that the original only ran past. A delay above 100 would throw in Java's `Thread.sleep` and spin; here it waits the shortest time the browser allows. There is no win or loss, as in the applet.

:::tip
Set the shade to 0, press Start, and watch the red corners slide. Then set it to 100: the same corners are still moving, but now the still shapes let you follow them as one object.
:::
