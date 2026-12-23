---
game: "This is a picture, not a game to win: dots on a circle are joined into a star that can be turned inside out."
howToPlay: Press Go to slide the dots, or tick Drag manually and drag one (or focus it and use the arrow keys; Shift makes bigger steps). Change n and d for other stars, then press Reset to start again.
---

The cut-the-knot page asks what a polygon really is when its corners overlap. Its applet keeps every corner on one circle and moves them in two opposing groups, so a single star can pass through shapes that look like several smaller stars. The live page still embeds the Java applet (`APPLET CODE="PolyStar" WIDTH=500 HEIGHT=400`), so this port follows the bytecode rather than an archived copy.

## Building a star from n and d

Start with `n` equally spaced dots on a circle. Number them `0` to `n-1`, put dot `i` at angle `d·2π·i/n`, and join the dots in index order. That is the [star polygon](wiki:Star_polygon) written `{n/d}`: each edge skips `d-1` dots along the circle.

The page says an `{n/d}` star is normally reduced until `n` and `d` share no factor, while a non-reduced pair draws [gcd](wiki:Greatest_common_divisor)(n,d) overlapping copies of a star with `n/gcd(n,d)` dots. The logic test walks every one of the 560 settings with `3 ≤ n ≤ 34` and `1 ≤ d ≤ n-1`: following the step `d` always closes after exactly `n/gcd(n,d)` dots, and `{14/2}` really is two heptagons sharing seven physical positions.

## Sliding the dots in opposite directions

Pressing Go repeats the applet's `UpdatePoints(k)` for `k = 1, 2, ..., 8n`. At step `k`, dot `i` sits at angle

> `d·2π·i/n ± k·2π/(8n)`, plus when `i` is odd and minus when it is even.

So the two [parity](wiki:Parity_(mathematics)) classes slide apart and back together; after `8n` steps each dot has turned a full circle and the original picture returns. In manual mode the applet measures an unsigned angle `t` from the dot's starting place to the pointer, then adds `t` to one parity class and subtracts it from the other. Here the sign depends on the parity *of the dot you dragged*: grabbing an even dot gives the mirror image of the automatic twist. The test checks all 8n steps of every setting and a thousand random drags against a second transcription of those formulas.

Two small wording changes are deliberate. The page calls the checkbox "Auto update", but the applet labels it "Drag manually"; this page keeps the applet's label. The applet leaves Go disabled until that checkbox is toggled, which hides the animation the page describes; here Go is available from the start.

## From {14/2} to {14/5}, and the multiples of four

The page claims a continuous twist can turn `{14/2}` into `{14/5}`. Sweeping all `112` steps confirms it: at step `25` the dots sit one per position and joining them in index order advances `9` places each time. That star is `{14/9}`, the same edges as `{14/5}` traversed backwards, because `14 - 9 = 5`. At step `8` the dots coincide in pairs, exactly the kind of overlap Grünbaum calls one polygon with shared vertices.

"Works best when n equals twice a prime" also holds in this sweep: for `n = 2p` with `p` an odd prime up to 17, the only new single star has step `p+2` and is coprime to `n`. The page's remark about multiples of four is more a visual impression than a new exact star: in the whole sweep for `n = 8, 12, ..., 32` no index-order step is constant, while at the halfway twist the dots fall into only `n/4` distinct places. The test asserts that corrected statement rather than a non-existent `{n/q}` endpoint.

## The billiard aside on the same page

The page also describes a ball shot at 60° from the base of an [equilateral triangle](wiki:Equilateral_triangle): it returns to its start after a trip whose length does not depend on the starting point, except at the midpoint, where the trip is half as long. Unfolding the reflections into a straight line through a triangular tiling explains both facts. The logic test simulates the rebounds for 19 starting points: the trip is three side-lengths everywhere and one and a half side-lengths from the midpoint. This paragraph is a claim on the page, not part of the applet.

:::tip
Try `n = 14`, `d = 2`, press Go and watch the moment around step 25 when the crossing lines suddenly look like a new star; then tick Drag manually and drag an even-numbered dot to see the mirror-image twist.
:::
