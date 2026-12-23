---
game: Two towns sit on opposite sides of two rivers. Find where to put two straight bridges so the whole road between the towns is as short as possible.
howToPlay: Drag the towns, the river banks or the small C dots with a mouse or finger; you can also focus a dot and use the arrow keys. Press Check the construction to test what you see.
---

With one river you slide just one town by the width of the river. With two rivers you slide *both* towns, and the stretch of road between the rivers has to line up as well. The trick that makes this easy is a [translation](wiki:Translation_(geometry)): sliding a whole picture without turning it.

## One river: slide one town

For a single river the bridge is always a fixed vector `V`, from the near bank to the far bank. If the bridge starts at C on the near bank, its other end is `C' = C + V`, so the land part of the road is `AC + C'B = AC + CB'`, where `B' = B - V`. The [triangle inequality](wiki:Triangle_inequality) says `AC + CB' ≥ AB'`, with equality exactly when C lies on the straight segment AB'. That is the whole one-river puzzle: cross where AB' meets the near bank.

## Two rivers: slide both towns

The two-river page states the construction exactly like this: let A' be A translated in the bridge direction of the river nearest to A, toward that river; let B' be B translated toward the second river. Join A' and B'. The intersections of A'B' with the banks farthest from A' and B' show where the bridges go. Its precise claim is that, if the bridges are CC' and C''C''', then for the shortest route `AC ∥ C'C'' ∥ C'''B` — the three land pieces are [parallel](wiki:Parallel_(geometry)). Here the two bridge vectors are d0 and d1, so `A' = A + d0` and `B' = B - d1`; the solid road is drawn at the two crossings of A'B' with the far banks, and its other two ends are straight across the rivers.

## Why this road is the shortest

Both bridges have a fixed length, so only the land pieces can change. Replacing each land-plus-bridge pair by a translation turns the route into a broken line from A' to B' with the same total length. A straight line is the shortest broken line, so the minimum is exactly `|A'B'| + |d0| + |d1|`. The logic test checks the parallel claim and this formula on hundreds of layouts, then searches about twenty thousand positions for each of 80 of them: no pair of bridge positions makes a shorter road. The page's claim holds.

## When the picture stops making sense

The old page warns that the question is meaningless if a town ends up inside a river, if the two rivers are dragged over each other, or if the two banks of one river are swapped: they play different roles. Those arrangements are detected here and the construction is hidden. Dragging a bank near one of its ends turns the whole river, and its partner turns with it; dragging near the middle slides both banks together without turning them. This is the two-river version of Building Bridge: there only one town is translated and only one crossing is needed.

:::tip
Try dragging C and C'' onto the dashed straight line: the dashed road should settle exactly on top of the solid shortest road.
:::
