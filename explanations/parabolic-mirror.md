---
game: Light from a special dot bounces off a curved dish and travels straight up in parallel lines; there is nothing to win or lose.
howToPlay: "Drag the red dot or the dot on the dish, slide Rays from 0 to 60, and use the two buttons to compare the focus with the old applet's dot."
---

A dish shaped like a parabola can turn light from one special point into a straight beam, or gather a straight beam back into that point. The surprise is how exactly the curve makes this happen — and the old Java applet drew its red source somewhere else. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParabolicMirror.shtml) still embeds the applet this port follows.

## The curve the applet draws

Every [conic section](wiki:Conic_section) has a reflecting property; here it is the [parabola](wiki:Parabola). On the applet's 400 by 300 board the curve is drawn in steps of 2 from

> `y = H - A - x²/(4A)`, with `H = 300`, `A = 50`, and `x` measured sideways from the middle line.

Its lowest point is `(200, 250)` and its ends sit at `(0, 50)` and `(400, 50)`. For a parabola `y = x²/(4f)` the focal length is `f = A = 50`, so the true [focus](wiki:Focus_(geometry)) is 50 board units above the lowest point: `(200, 200)`, the hollow ring on screen.

## Why light leaves in a straight line

The page says light from the focus reflects parallel to the axis. The tangent to this curve at sideways offset `x` has slope `x/(2A)` (upwards). Reflecting the vector from the focus to that point in the tangent cancels its sideways part exactly: the outgoing vector is `(0, x²/(4A) + A)` — straight up, whatever `x` is. That is the [law of reflection](wiki:Law_of_reflection) in algebra, and the logic test checked it at 53,405 sampled points with `A` from 1 to 100 and three offsets of the dish, plus 6,000 random boards: the largest sideways component was below `1e-12`.

The page also says the same idea works backwards for radio telescopes and dish television: a ray arriving straight down reflects through the focus. The test followed 53,405 such rays and every one crossed the axis within `1e-8` units of the focus. That is the principle of a [parabolic reflector](wiki:Parabolic_reflector) used in reverse.

## What the old applet actually drew

The Java canvas put its red dot at `(200, H/2 - 2A) = (200, 50)`. That is the height of the dish's rim, 150 board units above the parabola's true focus, so rays launched from that dot do *not* come back parallel: at offset 40 they leave about 32° off the axis, and at offset 120 about 57°. The page's sentence is right for a source *at the focus*; the old picture's dot was simply not there. This port starts the source at the true focus, as the page describes, and keeps the old placement on the *Original spot* button so the difference is easy to see.

The only control in the illustration was the horizontal ray slider: 0 to 60, starting at 5, with spacing `Dn = max(4, (width/2)/N)`. At 0 nothing is drawn; at 1 only the middle ray. The applet also carried unused fields `P`, `PT`, `Line`, `Nice` and `Tt = 120` from its "Parabolic Mirror, Theory" sibling, with no mouse handling at all. This port keeps the slider, uses `Tt = 120` as the starting spot of the draggable point on the dish, and adds the two handles and two source buttons for exploration.

:::tip
Set Rays to 60, press Original spot, then drag the point on the dish sideways and watch the green ray tilt. Press Put source at focus and it snaps back to straight up.
:::
