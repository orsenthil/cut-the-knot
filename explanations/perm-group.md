---
game: "Two random shuffles, f and g, are multiplied in both orders, and each one is also \"conjugated\" by the other."
howToPlay: "Press \"Reset\" for new shuffles. Tick \"Show cycles\" to write them as loops, and look at the loops of f&#8315;&sup1;gf and g."
---

Permutations of `1, ..., N` can be multiplied: do one and then the other. Written as `fg`, the left one is carried out first, so `(fg)(k) = g(f(k))`. The page shows `fg`, `gf`, and the two conjugates `f<sup>-1</sup>gf` and `g<sup>-1</sup>fg`.

## Conjugates are the same loops, renamed

Write `g` as a product of cycles, say `(a<sub>1</sub> a<sub>2</sub> ... a<sub>k</sub>)`. Then `f<sup>-1</sup>gf` has the cycle `(f(a<sub>1</sub>) f(a<sub>2</sub>) ... f(a<sub>k</sub>))`: every number is replaced by its image under `f`. To see it, start at `f(a<sub>i</sub>)`: `f<sup>-1</sup>` takes it to `a<sub>i</sub>`, `g` to `a<sub>i+1</sub>`, and `f` to `f(a<sub>i+1</sub>)`. The test confirmed it for every pair of permutations of up to 5 numbers and for 20,000 random pairs up to 12 numbers.

## Same shape, different permutation

So `g` and `f<sup>-1</sup>gf` have the same number of cycles of each length; they are [conjugate](wiki:Conjugacy_class). Since `gf = f<sup>-1</sup>(fg)f`, even `fg` and `gf` have the same shape of cycles, although as permutations they usually differ (the test found pairs with `fg &ne; gf` for every `N` from 3 to 5).

## Writing a cycle

A cycle can start anywhere: `(1 3 8 4)`, `(3 8 4 1)`, `(8 4 1 3)` and `(4 1 3 8)` are one cycle. This page, like the applet, always starts with the smallest element.

:::tip
Press Reset until f and g have different cycle shapes. Does f<sup>-1</sup>gf look like f or like g?
:::
