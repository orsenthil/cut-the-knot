---
game: Wiggly curves fill a square between −1 and 1, and there is nothing to win or lose.
howToPlay: Type the lowest and highest curve numbers, drag the dot along the bottom, and watch the numbers change. Press Check the claims to test the pattern.
---

Draw enough of these wiggly curves at once and the square fills with ink — except for pale, lens-shaped gaps that stay empty. Those gaps are the surprise, and they come straight from the definition.

## A cosine in disguise

The `n`-th curve is `T<sub>n</sub>(x) = cos(n · arccos(x))`, one of the [Chebyshev polynomials](wiki:Chebyshev_polynomials) of the first kind. The arccos only covers `−1 ≤ x ≤ 1`, and that is exactly the strip on show. Put `x = cos θ` with `0 ≤ θ ≤ π`: then `arccos(x)` is just `θ`, and the rule becomes `T<sub>n</sub>(cos θ) = cos(nθ)`. So each curve is a [cosine](wiki:Cosine) wave run `n` times fast, squeezed sideways by the change from θ to x.

Despite the cosines it is an ordinary [polynomial](wiki:Polynomial) in x: `T<sub>0</sub> = 1`, `T<sub>1</sub> = x`, `T<sub>2</sub> = 2x² − 1`, `T<sub>3</sub> = 4x³ − 3x`, and in general T<sub>n</sub> has degree n. Degrees here run from 1 to 100. Degree 0 is the flat line `y = 1`, and it is not offered; degrees above 50 are offered, all the way to 100.

## Between −1 and 1, with n roots

Since every value is cos(nθ) for some angle θ, every curve stays between −1 and 1 on the whole strip. All the curves meet at the top right corner point `(1, 1)`, because `T<sub>n</sub>(1) = 1` for every n; at the left edge they alternate, `T<sub>n</sub>(−1) = (−1)<sup>n</sup>`. The curve crosses zero exactly n times, at `x = cos((2k+1)π / (2n))` for `k = 0, …, n−1`, and its top and bottom touches — n + 1 of them, counting the corners — alternate between 1 and −1. Even-numbered curves are mirror images left-to-right, odd-numbered ones are point-symmetric; that is the [parity](wiki:Parity_(mathematics)) of n showing in the picture.

## Two steps back

Every curve can be built from the two before it:

> `T<sub>n+1</sub>(x) = 2x · T<sub>n</sub>(x) − T<sub>n−1</sub>(x)`

This is the angle-addition rule in disguise, since `cos((n+1)θ) + cos((n−1)θ) = 2 cos θ · cos(nθ)` and `cos θ` is x. So from `T<sub>0</sub> = 1` and `T<sub>1</sub> = x`, a [recurrence](wiki:Recurrence_relation) generates the whole family — and the two formulas agree everywhere on −1 ≤ x ≤ 1, which is what Check the claims is testing when it passes.

## Where the ghost gaps come from

Look at the special angles. At `x = 1/2` the angle is θ = 60°, and `cos(n · 60°)` cycles through only four values as n grows: `1, 1/2, −1/2, −1`. At `x = 0` (θ = 90°) the values are only `1, 0, −1`, and at `x = 1` every curve passes through the single value 1. So near those x positions, dozens of curves squeeze through the same few meeting points and then fan out; the pale lenses are the empty wedges between neighbouring fan lines, with no drawn curve passing through them. They are empty space, not an extra curve hiding in the crowd.

No large crowd is needed for the squeeze itself: even degrees 1, 2 and 3 all meet at `(1, 1)`, and the two odd ones also meet at `(0, 0)` and `(−1, −1)`. Drawing more curves only makes the fan — and its gaps — easier to see.

:::tip
Set Min to 1 and Max to 30 and watch the ghost gaps near x = −1/2, 0 and 1/2, then drag the probe dot to x = 1/2 and read off how the values jump between 1, 1/2, −1/2 and −1. Max can go on to 100, where the curves crowd into solid stripes.
:::
