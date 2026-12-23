---
game: Four movable dots make two circles that always turn out the same size.
howToPlay: Drag the dots, or focus a dot and use the arrow keys. Tick the boxes to show more lines and circles.
---

Move `X` anywhere you like: the two circles through the reflected points stay exactly the same size. The reason uses only what a reflection does to distances and angles.

## Reflecting in the bisector

`I` is the [incenter](wiki:Incenter) of triangle `ABC`, the point where its angle bisectors meet, and `AI` bisects the angle at `A`. Reflecting in `AI` therefore swaps the rays `AB` and `AC`: `B<sub>i</sub>` lands on the line `AC` with `AB<sub>i</sub> = AB`, and `C<sub>i</sub>` lands on the line `AB` with `AC<sub>i</sub> = AC`. Reflecting instead in the line `AX` gives `B<sub>x</sub>` and `C<sub>x</sub>`, still at the same distances from `A`. Each pair of mirrors is a [reflection](wiki:Reflection_(mathematics)) in a line through `A`, so every reflected point keeps its distance from `A`.

## Two mirrors make a turn

Reflecting in `AX` and then in `AI` is the same as one [rotation](wiki:Rotation_(mathematics)) about `A`, through twice the angle from `AX` to `AI`. That turn sends `B<sub>x</sub>` to `B<sub>i</sub>` and `C<sub>x</sub>` to `C<sub>i</sub>`. So triangles `AB<sub>i</sub>B<sub>x</sub>` and `AC<sub>i</sub>C<sub>x</sub>` are both isosceles at `A` with the same apex angle, and their base angles match too:

> `&ang;AC<sub>i</sub>C<sub>x</sub> = &ang;AB<sub>i</sub>B<sub>x</sub>`

## Why the circles are congruent

Let `B<sub>j</sub>` be the reflection of `B<sub>i</sub>` in `AX` (tick **Show extra reflection**). With [directed angles](wiki:Directed_angle) modulo 180&deg;, the angle `&ang;BC<sub>i</sub>C<sub>x</sub>` equals `&ang;AB<sub>i</sub>B<sub>x</sub>`, and reflecting in `AX` turns `&ang;BB<sub>j</sub>C<sub>x</sub>` into `&ang;CB<sub>i</sub>B<sub>x</sub>`. Since `B<sub>i</sub>` lies on the line `AC`, those two angles at `B<sub>i</sub>` add to 180&deg; modulo 180&deg;, so `B, C<sub>i</sub>, C<sub>x</sub>, B<sub>j</sub>` are [concyclic](wiki:Concyclic_points): `B<sub>j</sub>` lies on the [circumcircle](wiki:Circumcircle) of `BC<sub>i</sub>C<sub>x</sub>`. But reflecting that whole circle in `AX` sends `B` to `B<sub>x</sub>`, `C<sub>x</sub>` to `C` and `B<sub>j</sub>` to `B<sub>i</sub>` — exactly the other circle. A reflection preserves lengths, so the two circles are [congruent](wiki:Congruence_(geometry)).

> `radius(CB<sub>i</sub>B<sub>x</sub>) = radius(BC<sub>i</sub>C<sub>x</sub>)`

## The pictured case, and the edges

Read with ordinary (unsigned) angles, the step `&ang;AB<sub>i</sub>B<sub>x</sub> + &ang;CB<sub>i</sub>B<sub>x</sub> = 180&deg;` holds only when `AB &lt; AC` and `B<sub>i</sub>` falls between `A` and `C`. If `AB &gt; AC`, then `B<sub>i</sub>` falls beyond `C`, the angle `&ang;AB<sub>i</sub>C` is 0&deg; rather than 180&deg;, and that sum is generally not 180&deg;. The pictured case behaves as printed, the other case does not — yet the circles are still congruent, because the directed-angle argument above, and `B<sub>j</sub>` lying on the circle, hold in every position. Two positions have no circles at all: if `X` lies on the line `AI` then `B<sub>i</sub> = B<sub>x</sub>` and `C<sub>i</sub> = C<sub>x</sub>`, so each triple collapses to two points. When `A` comes within 3 units of `B`, `C` or `X`, the circles are hidden rather than drawn stale.

:::tip
Tick **Show big circles**: the dashed circles centred at `A` through `B, B<sub>i</sub>, B<sub>x</sub>` and `C, C<sub>i</sub>, C<sub>x</sub>` show that every reflected point is the same distance from `A` as the point it came from. Then swap the lengths `AB` and `AC` by dragging and watch the proof's pictured case flip.
:::
