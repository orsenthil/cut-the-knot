---
game: Cover the whole hexagon by pairing up neighboring triangles into diamond-shaped tiles with no single triangle left over.
howToPlay: Click or tap one triangle, then click a neighbor next to it to join them (or use the arrow keys and Enter).
---

A regular hexagon of side `N` is divided into `6N²` unit triangles, so a complete tiling uses `3N²` rhombi (called *calissons* after the diamond-shaped French sweet). Each rhombus can lie in one of three directions—and remarkably, no matter how you tile the hexagon, all three directions always appear in the exact same number: `N²` each.

## Seeing the tiling in 3D

Switch to **Rhombi** and turn on **Use color** after finishing a board. The flat [lozenge tiling](wiki:Rhombus_tiling) suddenly looks like a stack of unit cubes packed inside an `N × N × N` corner of a room. Guy David and Carlos Tomei published this in 1989 as a "Proof Without Words": if you view the 3D stack from the three coordinate directions—top, left, and right—each view projects cleanly onto an `N × N` square made exclusively of faces of one orientation. Therefore each orientation must appear exactly `N²` times.

## General hexagons and illusions

The same 3D projection works for any semi-regular hexagon with opposite sides equal (lengths `a, b, c, a, b, c`): the three faces of an `a × b × c` box have areas `ab`, `bc`, and `ca`, so every complete tiling uses `ab`, `bc`, and `ca` rhombi of the three types. Because the drawing is an [orthographic projection](wiki:Orthographic_projection), your eyes can flip between seeing cubes sticking out or carved in—the same depth ambiguity as the [Necker cube](wiki:Necker_cube). Even when a corner momentarily looks like an impossible figure, a consistent 3D stack of unit cubes always exists.

## How many tilings are there?

Because each tiling corresponds one-to-one with a stack of unit cubes inside an `N × N × N` box (a [plane partition](wiki:Plane_partition)), the total number of tilings is given by Percy MacMahon's product formula:

> `M(a, b, c) = ∏ (i + j + k − 1) / (i + j + k − 2)` over `1 ≤ i ≤ a, 1 ≤ j ≤ b, 1 ≤ k ≤ c`.

Exhaustive search in our logic test confirms all `2` tilings for `N = 1`, all `20` for `N = 2`, and all `980` for `N = 3`—and every single one has exact orientation counts `(N², N², N²)`.

:::tip
Try finishing an `N = 3` board in Sticks mode, then switch to Rhombi with Use color checked. Can you spot how flipping any 3 rhombi that meet in a small hexagon adds or removes one 3D cube?
:::
