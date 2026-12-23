---
game: "This is a picture to explore, not a game to win or lose: curling semicircles build a long chain of square roots."
howToPlay: Change n with the less and more buttons or by typing a number, tick Show labels, and set Accuracy to choose how many decimal places the labels show. Watch the finished number as n grows.
---

Each curling semicircle takes one square root. Put enough of them together and they build the nested number `√(1+√(2+√(3+…+√n)))`. The surprise is how that finished number behaves as `n` grows: it never reaches 2.

## One semicircle, one square root

Draw a [semicircle](wiki:Semicircle) on a diameter that runs along one axis from `−1` to a point a distance `d` on the other side of the origin. Where the semicircle crosses the other axis, it is a distance `√d` from the origin. That is the [geometric mean](wiki:Geometric_mean): the two parts of the diameter are `1` and `d`, and the height where they are split obeys `h² = 1 × d`, so `h = √d`.

Then lengthen that distance by the next whole number, counting down, and use the new point as the far end of the next diameter, on the next axis round. In this picture the semicircles turn south, west, north, east, and round again. For `n = 4` the first semicircle meets its axis at `√4 = 2`; lengthening by 3 gives the next length, `3 + √4 = 5`, and so on.

## Reading the labels backwards

The label on each semicircle is the length *before* its square root is taken. Call them `d₀, d₁, d₂, …`. They obey

> `d₀ = n, &nbsp; next length = √d + m`

where `m` counts down `n−1, n−2, …, 1`. The finished number is the square root of the very last label. For `n = 5` the labels read `5.0, 6.24, 5.5, 4.34, 3.08`, and the finished number is `√3.08… ≈ 1.7562`. So the printed lengths themselves are mostly bigger than 2: the claim about staying below 2 is about the finished number, after that last square root.

Every length here is built only from straight lines, circles and marking off lengths on the axes, so every one is a [constructible number](wiki:Constructible_number): a square root of a constructible length is again constructible, by exactly the semicircle trick above.

## Why the finished number stays below 2

Call the tail starting at `k` by `T<sub>k</sub> = √(k+√(k+1+…+√n))`, so the finished number is `T₁`. The key bound is

> `T<sub>k</sub> &lt; k+1 &nbsp; for every k from 2 to n`

Work backwards from the inside. The innermost tail is `T<sub>n</sub> = √n &lt; n+1`. Now suppose `T<sub>k+1</sub> &lt; k+2`. Then `T<sub>k</sub> = √(k+T<sub>k+1</sub>) &lt; √(2k+2)`, and `√(2k+2) &lt; k+1` because `(k+1)² = k²+2k+1` is bigger than `2k+2` whenever `k ≥ 2`. So the bound holds for `k` too, and stepping back to `k = 2` gives `T₂ &lt; 3`. One more root finishes it: `T₁ = √(1+T₂) &lt; √4 = 2`. This works for every `n &gt; 1`, however long the chain.

## As n grows, the number settles

Lengthening the chain can only push the finished number up: every operation in it, adding and taking square roots of positive lengths, preserves order. But the bound above caps it below 2, so the values settle towards a [limit](wiki:Limit_(mathematics)), about `1.7579327566`. The deep terms are damped by all the square roots above them, so the settling is fast: by `n = 17` the value already agrees with the `n = 124` value to better than a trillionth. That is why the `n = 124` picture is a tight pinwheel of almost-coinciding arcs.

At `n = 32` and above the labels would crowd that pinwheel, so the picture stops showing them there; the finished number still appears in the line under the picture.

:::tip
Try n = 2, then 4, then 5, and watch the finished number climb towards 1.7579… Then jump to n = 124 at Accuracy 5 and read the last length: its square root is the same settled number.
:::
