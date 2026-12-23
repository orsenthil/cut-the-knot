---
game: Find the permanent of a square, which adds up all of its rook products, using a clever shortcut that needs far fewer products.
howToPlay: Press Next term to add one line at a time and watch the running total. Change the size, or get a new square.
---

The permanent adds `n!` products. In 1963 Herbert Ryser found a way with only `2&#8319;` terms, one for each set of columns. It is still the fastest general method known.

> `perm(A) = (&minus;1)&#8319; &sum;<sub>S</sub> (&minus;1)<sup>|S|</sup> &prod;<sub>i</sub> (&sum;<sub>j&isin;S</sub> a<sub>ij</sub>)`

## Too much, then take some back

Multiply out the row sums for a set `S` of columns. You get every way to pick one entry from each row using columns in `S`, repeats allowed. The full set gives every pick, including ones that use a column twice. Subtract the picks that avoid one column, add back those that avoid two, and so on. That is [inclusion&ndash;exclusion](wiki:Inclusion%E2%80%93exclusion_principle). What survives are the picks that use every column, and since there are `n` rows, each column exactly once: the rook products of the permanent.

## Faster, but still exponential

With `n &minus; 1` multiplications per term, Ryser needs about `n&middot;2&#8319;` multiplications against `n&middot;n!`. That is 9,207 against 32,659,200 at `n = 10`. But `2&#8319;` still doubles with every extra row. Compare the determinant's `n&sup3;/3`: VP &ne; VNP says, roughly, that no circuit for the permanent can be anywhere near that small. The logic test checked Ryser's formula against the full sum on 600 matrices, and the inclusion&ndash;exclusion count itself.

:::tip
Watch the 3 &times; 3 total: the three single columns and the three pairs overshoot and undershoot before the last term lands on the permanent.
:::
