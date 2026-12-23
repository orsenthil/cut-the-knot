---
game: Hop back and forth between two crossing lines, every hop the same length, and see if you get back to where you started.
howToPlay: Drag dot C or D to choose the first hop, then press a step button. Click an empty part of the picture to clear the walk.
---

This is a problem of Dan Shapiro. The lines meet at the angle `f = 180°·m/n`. Write that fraction in lowest terms, `f = 180°·p/q`. The first step, C to D, sets the step length `L`.

## Unfold the walk

Two steps of the same length that meet on a line make an [isosceles triangle](wiki:Isosceles_triangle). Chasing its angles shows that if the next step is mirrored in the line through O that the walk has just touched, the angle between it and the step before is `180° − 2f`, wherever C and D are. (For `f` above 90° the angle you can measure is `2f − 180°`.) Keep mirroring and you get the phantom walk: equal sides, each turning by `2f` the same way.

Its corners all lie on one circle that passes through O, of radius `L / (2 sin f)`, because each side is seen from O at the same [inscribed angle](wiki:Inscribed_angle) (when the lines are not on top of each other). Mirroring in a line through O keeps distances from O, so each phantom corner is exactly as far from O as the real one. The two “distances” boxes show this.

## Regular polygons and stars

After `q` sides the phantom has turned `p` whole times and closes. For `q` of 3 or more it is a [regular polygon](wiki:Regular_polygon) when `p` leaves remainder 1 or `q − 1` on division by `q`, and a [star polygon](wiki:Star_polygon) otherwise. For `q = 2` it just goes to and fro.

If C is not at O, an exact walk that never gets stuck is back after `N = 2q` steps, so the phantom is traced twice and `f = 360°·p/N`. William McWorter’s argument, given on the original page, shows in the “steps” boxes: in general the real steps point in `2q` different directions and the phantom steps in only `q` of them.

If `p/q` is a whole number the two lines lie on top of each other, and the walk never comes back.

## Starting at O: only half true

Drag C onto O. The page says that after `n` steps you then get a phantom `n`-gon, traced once, so `f = 180°/n` (or `180°·p/n` for a star). That works when the number of steps is odd. When `q` is even it is false: step number `q/2` is at right angles to the line it left, so the only next step goes straight back, and the walk stops with “Attempt to retrace!”. Try `m = 1, n = 4`.

## The one-pixel rule

The applet calls the walk finished when it comes within one pixel of C, and calls a step a retrace when it would land within one pixel of the corner you have just come from. This page keeps that rule, so some walks end too soon. With C and D where they start, there are 1,180 settings of `m` and `n`. In 46 the lines lie on top of each other. Of the other 1,134, only 888 are happily back after `2q` steps; 122 say so earlier after a near miss, 118 stop with “Attempt to retrace!”, and 6 end in “Precision error” after passing very close to O. For example, `m = 4, n = 21` stops after 10 steps, about half a pixel from C, though the exact walk needs 42.

As in the applet, O stays put and A and B (the lines) move only with `m` and `n`. One help is added here: C jumps onto O when you move it very close.

:::tip
Set `m = 2, n = 5`, tick “phantom lines” and press Ten steps to draw a five-pointed star twice. Then drag C onto O: now five steps are enough.
:::
