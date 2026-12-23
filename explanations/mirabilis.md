---
game: Move the point on a curve and watch the curve turn around its centre instead of changing shape; there is nothing to win.
howToPlay: Drag the dots, or focus one and use the arrow keys. Use the sliders and the checkbox to move a second curve and show it.
---

Moving the point P does not stretch this curve. It only turns it around its centre — and a second copy keeps crossing the first one however far you move it. That is the wonder of the [logarithmic spiral](wiki:Logarithmic_spiral).

## One rule for every point

The applet draws `r = C·a^φ` with `a = 1.1`, where `r` is the distance from the centre O and `φ` is the turn angle in radians. Each time `φ` grows by `2π` (one full turn), the radius is multiplied by `1.1^(2π) ≈ 1.82`. The curve keeps the same [shape](wiki:Shape) at every size: it is [self-similar](wiki:Self-similarity).

## Why dragging P only turns it

From the angle and distance of P the applet recovers `C = |OP| / a^(8π + φ)`. Every point on that curve gives the *same* `C`, so dragging P along it changes only `φ`: the whole curve turns through that angle and nothing else changes. The live page says "however you move the latter the spiral remains the same: at most it rotates"; the logic test walks many turns of the curve and confirms this.

## Why two curves keep crossing

The second spiral has its own point Q but the same centre O, so its constant `C` is generally different. Its equation is the first one with a shifted angle: `r₂(φ + gap) = r₁(φ)` for `gap = ln(C₁/C₂)/ln(a)`. Two such curves are the same [rotation](wiki:Rotation) of each other, and each is drawn from about 2 px out to the canvas diagonal — more than a full turn — so they must overlap near the centre. The applet's checkbox is labelled "Show second spiral"; here it starts unchecked and the slider sets Q's distance. The live page mentions two sliders (radius and "phase"); this port keeps both, as sliders for Q's distance and direction around O.

## How the curve is drawn

`UpdateConstants` reads P, then `Draw` walks half a turn at a time. It takes `N = |4·ln|OP||` steps to start with and multiplies the step count by `1.16` each half-turn, stopping when the radius reaches the canvas diagonal. Segments ending within 2 px of O are skipped. At exactly `|OP| = 1` the step count is zero and the old applet spins forever; this port stops safely and asks you to move P away from O.

:::tip
Press S to show the second spiral, then drag Q: the two curves stay tangled no matter how far away you put it.
:::
