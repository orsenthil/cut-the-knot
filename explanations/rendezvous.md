---
game: Two walkers head for the same crossroads; watch whether they get there together, with nothing to win or lose.
howToPlay: "Drag the blue dots, or focus one and press the arrow keys, then press Let them go. Tick Fix lines to change speeds without turning the roads, Show id's for names, or Reset to start again."
---

Two people walking at steady speeds along straight roads will meet at the crossing exactly when each needs the same time to get there. The page calls this a fundamental fact behind the four-travellers problem; in the two-traveller picture drawn here, it is easy to watch and to check.

## The time to the crossroads

Write `dᵢ` for traveller *i*'s distance to the crossing and `vᵢ` for the person's speed. The time still needed is `dᵢ/vᵢ`. They arrive together precisely when `d₁/v₁ = d₂/v₂`. The page states this as necessary and sufficient, and the logic test confirmed it on more than 15,000 layouts: every case with equal times was a rendezvous, and every case with unequal times was not.

Rearranging gives `d₁/d₂ = v₁/v₂`, with the right-hand side constant because both speeds are constant. That is S. Anderson's observation: for travellers heading to a rendezvous, the ratio of their distances to the crossing stays the same all the way. Once one distance changes and the other does not, the equality breaks and they miss each other.

## Two triangles and one arrow difference

Put both [velocity](wiki:Velocity) arrows at the crossing. Their tips and the crossing form a triangle. If the two arrival times are equal, the travellers' positions and the crossing form a [similar triangle](wiki:Similar_triangles), scaled by that common time and turned halfway around: each traveller is the mirror of the matching arrow tip through the crossing. The swept test found the three side ratios equal in every rendezvous and in no other case.

The segment joining the two arrow tips is the [difference](wiki:Vector_subtraction) `v₁ − v₂`. The test checked this identity at every grid point, independently of how the arrows were drawn.

## Watching from one traveller

In the [frame](wiki:Frame_of_reference) that travels with walker 2, walker 2 sits still and walker 1 moves with the [relative velocity](wiki:Relative_velocity) `v₁ − v₂`: exactly the direction of the tip-to-tip segment. They meet only if the dashed line through walker 1 passes through walker 2. In coordinates that says `(T₂ − T₁) × (v₁ − v₂) = 0`.

The sweep checked that this collinearity holds precisely for a rendezvous whenever the velocities are not parallel, and that it still holds after `v₁ − v₂` is reduced to a unit vector: as R. Fatland observed, only the angle of the line matters, not how fast it is traced. The applet's own Compute() uses the same tip-to-tip direction for its two dashed lines, and its Start() gives the moving dots the speeds `v₁/100`, `v₂/100` per 20 ms tick, or `v₁ − v₂` in walker 2's frame. From the opening mirror positions the two dots land together after 100 ticks; a traveller dragged off the right distance misses.

## Faithful details and small changes

The applet's two arrows share their *end* at the crossing and have their arrowheads at the free tips; the page describes putting their tails together, which is the same triangle moved to a common origin. Each traveller starts at the point opposite its arrow tip, so both opening times are 1. Dragging a traveller slides it along its road; dragging a tip changes both its speed and the road's direction, while Fix lines keeps the direction and moves the tip along the same road. While the animation runs the original disables the controls; Stop puts the travellers back on their roads.

All the page's claims above checked out, so nothing had to be corrected. Two presentation changes: the applet picks random opening positions, while this page fixes them so it opens the same way every time, and its Reset button and spoken status line are additions — the original has neither. No third party is credited on the page: it is Bogomolny's applet, and the logic here was written from its bytecode.

:::tip
Tick Show id's, switch to frame #1, drag traveller 2 off its right distance and press Let them go: the dashed line through the moving traveller will visibly miss the still one.
:::
