---
game: Six secret dots were sent with a little shake; see which pair of arrows can tell where each one really came from.
howToPlay: Pick a point, then switch between the short arrows and the long arrows. Turn up the shake to see when even the short arrows get it wrong.
---

Here a lattice becomes a lock. Everyone may know the dots, but only the holder of a short basis can undo the shake. This is the idea behind the [GGH scheme](wiki:GGH_encryption_scheme), and in spirit behind [Learning With Errors](wiki:Learning_with_errors), on which today's standard ML-KEM is built.

## Two keys, one lattice

The private arrows are `g₁ = (5, 1)` and `g₂ = (−1, 4)`. The public ones are `p₁ = 3g₁ + 4g₂ = (11, 19)` and `p₂ = 5g₁ + 7g₂ = (18, 33)`. The numbers `3·7 − 4·5 = 1`, so each pair can be rebuilt from the other and both make the same dots, with the same area 21 per dot.

## Rounding with a basis

To read a shaken point `c`, write it as `c = t₁·b₁ + t₂·b₂`, round `t₁` and `t₂` to whole numbers, and take that dot. This is [Babai's rounding](wiki:Closest_vector_problem). Every point in the shaded cell around a dot rounds to that dot. The short arrows give a fat cell: any shake shorter than half its smallest height, about 2.06 here, is always undone (the dashed circle). The long arrows give a thin sliver with a safe radius of only 0.28. The logic test checked both radii, and over 500 messages at shake 1.5 the short arrows read all 3000 points right while the long arrows read only 706.

## Why not just look?

In the plane your eye finds the nearest dot at once, whatever the arrows. The real systems use lattices of hundreds of dimensions, where there is nothing to look at. Finding the nearest dot without a short basis there is the closest vector problem, and the best known methods, even on a quantum computer, take time that grows exponentially with the dimension. Claims of faster quantum algorithms for special lattices (integral ones, or modules over cyclotomic rings, see the necklace page) are exactly why researchers watch this field so closely.

:::tip
Set the shake to 2 and switch keys: the short arrows still never miss. At 2.5 or 3, find a point they get wrong, and look at where it landed in its cell.
:::
