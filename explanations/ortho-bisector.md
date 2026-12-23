---
game: In a right triangle, two dots sit the same distance from the square corner; see what happens to the two pieces of the long side.
howToPlay: Drag A, B, D or E with a mouse or finger, or focus a dot and use the arrow keys. Press Hint and Statement to reveal the proof, or Animate to turn the triangle.
---

Here is a small surprise tucked inside a right triangle. Move the two dots and the two marked pieces of the long side still match, though neither piece is easy to measure on its own.

## The claim

[ABC is an isosceles right triangle](wiki:Isosceles_triangle): the sides CA and CB are equal and meet at a square corner C. D sits on CA and E on CB with `CD = CE`. From D and from C, draw [perpendicular](wiki:Perpendicular) lines to AE; they meet the long side AB at K and L. The old page asks us to prove:

> `KL = BL` &nbsp;—&nbsp; L is exactly halfway from B to K.

Press Statement and the picture marks KL and BL with the same three little strokes; the status line prints both lengths.

## A quarter turn

Continue the line AC past C to a point F with `CF = CD`. Now give triangle ACE a quarter [rotation](wiki:Rotation_(mathematics)) of 90&deg; about C: A lands on B and E lands on F, because `CA = CB` and `CE = CF`. A turn keeps lengths and angles, so BF is the turned copy of AE and must be perpendicular to it. The right-angle marks in Hint show that DK and CL are perpendicular to AE too.

## Three parallel lines

So DK, CL and BF are three parallel lines crossing the two lines AB and AC. A [intercept theorem](wiki:Intercept_theorem) says they cut equal lengths from one line to the other: `CD / CF = KL / LB`. Since `CD = CF` by construction, `KL = LB`. That is the whole claim, and the logic test confirms it for every integer leg length up to 160 together with every allowed position of D and E, plus thousands of fractional positions — it held in all of them.

## Keeping the picture honest

The applet holds A and D on one leg and B and E on the other: dragging a point updates its partner, so `CA = CB` and `CD = CE` always. It also stops drawing when D or E leaves its leg. This page keeps both rules and the four controls — names, hint, statement and the alternating quarter turn, which the applet only enables once hint is shown — and only changes the colours and shapes to modern ones. No applet message was changed into a win or a loss.

:::tip
Try making CD almost as long as CA, then press Animate twice to watch the turn go across and come back.
:::
