---
game: A point runs round a circle. Watch how its across-and-up arrows match the arrows of the direction it is moving.
howToPlay: Press Start, or drag the point round the circle. Try Slow and Fast.
---

A point turning round the unit circle is at `r = (cos t, sin t)`. Its velocity `r&prime; = (cos&prime; t, sin&prime; t)` is tangent to the circle, so it is perpendicular to the radius:

> `cos t &middot; cos&prime; t + sin t &middot; sin&prime; t = 0`,

which is also what you get by differentiating `cos&sup2; t + sin&sup2; t = 1`.

## Two equal triangles

The radius, the blue cosine arrow and the red sine arrow make a right triangle. The velocity, split into an upright and a sideways arrow, makes another right triangle with the same sides, turned by a quarter turn. So the upward part of the velocity is as long as the cosine, and the sideways part as long as the sine. The logic test checked this at every whole degree. Notice how the order of the two velocity arrows flips four times in one turn.

## Reading off the derivatives

The sine grows while the cosine is positive (on the right half of the circle) and falls while it is negative, at exactly the rate `cos t`: `sin&prime; t = cos t`. The cosine falls in the upper half, where the sine is positive, and grows in the lower half: `cos&prime; t = &minus;sin t`. The test compared the velocity arrow with the change of `(cos t, sin t)` over a tiny step at all 360 angles.

## Euler's formula

The picture also fits [Euler's formula](wiki:Euler%27s_formula) `e<sup>it</sup> = cos t + i sin t`. Differentiating as if `i` were an ordinary number gives `(e<sup>it</sup>)&prime; = i e<sup>it</sup>`, and multiplying by `i` turns a [complex number](wiki:Complex_number) a quarter turn: `i e<sup>it</sup> = &minus;sin t + i cos t`, the velocity in the picture.

:::tip
Stop at 45&deg;, then at 135&deg;. Which arrow of the velocity changes sides?
:::
