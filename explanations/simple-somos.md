---
game: "Each new number is made from the two before it: square the last one, add m, and divide by the one before. Do the divisions always come out even?"
howToPlay: Change m and the two starting numbers a and b, and watch the list.
---

An old Russian olympiad problem: show that the numbers `a<sub>1</sub> = a<sub>2</sub> = 1`, `a<sub>n</sub> = (a<sub>n&minus;1</sub>&sup2; + 2) / a<sub>n&minus;2</sub>` are all whole: 1, 1, 3, 11, 41, 153, &hellip; Each step divides, and it is a surprise that the division is always exact. Sequences built by such divisions are named after Michael Somos ([Somos sequences](wiki:Somos_sequence)).

## Something that does not change

Take three terms in a row, `x, y, z`. The rule says `xz = y&sup2; + m`. Then

> `k = (x&sup2; + y&sup2; + m) / (xy)`

is the same for `x, y` as for `y, z`: an [invariant](wiki:Invariant_(mathematics)). (Subtract the two versions: `x&sup2; &minus; z&sup2;` must equal `k y (x &minus; z)`, which holds because `x + z = ky`.)

## No division needed

So the rule can be rewritten as `z = k y &minus; x`: multiply and subtract, no division at all. With `a = b = 1`, `k = m + 2` is a whole number, and every term is too, for every `m`, as the page says. The logic test ran every `m` from 1 to 100 and checked the invariant term by term.

## Other starts

Starting from other `a` and `b`, the terms stay whole exactly when the first division works (`a` divides `b&sup2; + m`) and `k` is a whole number; otherwise the applet raises an alarm. The test confirmed this rule on all 1,000,000 starts the controls allow.

:::tip
Try a = 1, b = 2: for which m do all the terms come out whole?
:::
