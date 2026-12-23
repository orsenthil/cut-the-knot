---
game: Drag the joints of a pantograph and watch one pencil draw a scaled copy of what the other draws.
howToPlay: Drag any round joint with a mouse or finger, or focus it and use the arrow keys. Turn Trace on to keep the pencil paths, and press Check the claims to test the ratios.
---

A [pantograph](wiki:Pantograph) is a copy machine made of sticks. Move one pencil and a second pencil somewhere else draws the same picture, bigger or smaller. Nothing is measured: the shape of the copy comes from the way the bars are joined.

## A zoom with centre A

The pivot A never moves. The linkage makes the far pencil C sit on the ray from A through B, at a fixed multiple of B's distance:

> `C = A + k (B − A)`&nbsp; with &nbsp;`k = AF/AD = AC/AB`.

That map is a [homothety](wiki:Homothety): a zoom about A. It sends every shape drawn by B to a similar shape drawn by C, k times as big, and it sends C's shapes back to B's, k times smaller. Drag B and C follows; drag C and B follows.

## Why the bars stay parallel

The joints are linked so that `E = F + (B − D)`. In other words `FE` and `DB` are the same arrow, so F, E, B, D is a [parallelogram](wiki:Parallelogram). Its opposite sides give `BE ∥ AF` (D slides on AF) and `BD ∥ CF` (E slides on CF). Those two parallels are the only thing the rest of the proof needs.

## The ratio alpha

Because `BD ∥ CF`, the triangles ACF and ABD are [similar](wiki:Similarity_(geometry)), so

> `AB/AC = AD/AF`.

Because `BE ∥ AF`, the triangles CAF and CBE are similar too, so `CE/CF = CB/CA`, and subtracting from 1 gives `EF/CF = AB/AC`. Writing α for `AD/AF = EF/CF`, all three ratios equal α and A, B, C lie on one line. The applet's page proves this with two extra points B′ and B″ on AC, and it holds for every position of the joints, not just the one drawn.

## What the check finds

The logic test does two things. It transcribes the applet's own construction a second time, straight from its bytecode, and compares it with the port for every joint over 900 drag targets. And at each of those positions it measures the page's claims: the two parallel pairs, the collinear points, and `AB/AC = AD/AF = EF/CF`. All hold.

One honest exception: the applet lets you drag D past A, or E past F. There the linkage folds over, and while the parallels and `AD/AF = EF/CF` survive, `AB/AC` no longer matches them. The applet has exactly the same quirk; this port keeps it and the line under the picture tells you when it happens. Drag the joint back and the ratios agree again.

:::tip
Turn Trace on, drag B around a loop, and see the green copy at C: every green step is the blue step stretched from A.
:::
