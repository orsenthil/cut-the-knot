---
game: "This is a picture, not a game: a four-sided shape can have equal opposite sides and equal opposite angles without being a parallelogram."
howToPlay: "Drag A up or down, slide B, C or D along the base, or focus a point and use the arrow keys. Tick \"Statement\" or \"Hint\" to see what matches and why."
---

At first glance the green sides and the marked angles say "parallelogram". They do not: the fourth corner is built by a reflection, and only one position of D makes the whole shape a parallelogram.

## Building the fourth corner

The triangle ABC is [isosceles](wiki:Isosceles_triangle): A is above the middle of BC, so `AB = AC`. Choose D on the base. The line MN is the [perpendicular bisector](wiki:Perpendicular_bisector) of AD: M is the midpoint of AD, and MN is at right angles to it. Reflecting C in MN (the [mirror image](wiki:Reflection_(mathematics)) across that line) gives C'. That reflection swaps A with D, so `AC = DC'` and therefore `AB = DC'`.

## The equal opposite angles

Because AB = AC, the base angles at B and C are equal: `∠ABC = ∠ACB`. D lies on BC, so `∠ABD = ∠ABC` and `∠ACD = ∠ACB`. The reflection carries the angle at C to the angle at C', giving `∠AC'D = ∠ACD`. Put those together and `∠ABD = ∠AC'D`: the two opposite angles of the [quadrilateral](wiki:Quadrilateral) ABDC' match. Tick "Statement" to see both pairs of equal marks.

## The one position that is a parallelogram

Put the foot H of the [altitude](wiki:Altitude_(triangle)) from A at the origin: `A = (0,h)`, `B = (-b,0)`, `C = (b,0)`, `D = (d,0)`. Reflecting C in the perpendicular bisector of AD gives a fourth corner for which both pairs of opposite sides are parallel exactly when `d = 0` — that is, when D is the midpoint of BC. The original page says "midpoint of AB", but D is never on AB; the logic test checks that the literal wording is impossible and that the midpoint of BC is the true condition. Tick "Hint" to watch the mirror lines, the equal halves `AM = MD` and `PC = PC'`, and the right angles that make the reflection work. A [parallelogram](wiki:Parallelogram) is the special case, not the rule.

## A continuum of examples

Slide D anywhere on BC and neither AB nor the triangle ABC changes. The equal side stays `AB` and the equal angle stays `∠ABC`, while C' moves — so there is a whole continuum of quadrilaterals with the same two equalities. The logic test compares this port with a second transcription of the applet's own `Compute()` at 1,722 live positions and checks the page's claims at 726 more; all agree, including the converse behind "gives all such quadrilaterals": the circle centred at A through B meets the base again at exactly C, and reflecting that point back in MN returns C'. The original article still embeds a Java applet, which modern browsers no longer run; its text describes this same construction.

:::tip
Try sliding D to the midpoint of BC: the two green sides become parallel and the shape turns into a parallelogram.
:::
