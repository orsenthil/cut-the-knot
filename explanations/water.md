---
game: Three jugs hold 3, 5 and 8 cups of water, and the biggest one starts full. Pour until a jug holds exactly 4 cups.
howToPlay: Choose a jug, then choose another to pour into. Pouring stops when the first jug is empty or the second is full. Use the arrow buttons to pour in one press, or Back to undo.
---

This is Alexander Bogomolny's *three jugs problem*. Two friends have a jug with 8 quarts of water and want to share it evenly; they also have empty jugs of 5 and 3 quarts. The surprising part is that the same simple pouring rule can measure *every* whole amount from 0 up to 8, not just 4.

## What one pour does

Call the amounts in the three jugs `x`, `y`, `z`. Pouring from one jug into another moves the smaller of two numbers: what is in the first jug, and the space left in the second. So one of them always ends empty or full. Water is never spilled, which gives an [invariant](wiki:Invariant_(mathematics)):

> `x + y + z = C = 8`

Every state is a point on this small grid of whole-number triples, and a pour is a step along one of its lines. Press "Show a way" to watch the search find a shortest route to the amount you asked for &mdash; six pours for 4 with 3, 5 and 8.

## Why every amount can turn up

The page claims that if `C = A + B` and `A` and `B` are [coprime](wiki:Coprime_integers), every amount `0 &le; q &le; C` can be measured. The reason is [modular arithmetic](wiki:Modular_arithmetic): filling the small jug and emptying it into the middle one changes the water in the big jug by `&minus;A` modulo `C`. Because `A` and `C` share no factor, the remainders `0, &minus;A, &minus;2A, &hellip;, &minus;(C&minus;1)A` are all different. They must therefore be *all* the remainders `0` to `C&minus;1`, and the big jug visits every amount. The logic test checks this exhaustively: for every coprime `A, B &le; 12` with `A + B &le; 20` (the applet's capacity limit), all amounts `0 &hellip; C` really are reachable, and each one appears in jug C.

## When it cannot be done

A pour only adds or removes a whole jugful, so if the sizes share a [greatest common divisor](wiki:Greatest_common_divisor) `g`, every amount you can ever hold is a multiple of `g`. With sizes 4, 6 and 10, `g = 2`, so 5 cups is impossible; the test confirms that no other amount turns up either. Coprime sizes are not enough by themselves: the extra condition `C = A + B` does real work. Jugs of 1, 1 and 5 have no common factor, yet with only two cups of room in the small jugs you can never isolate 2 cups in the big one. The page says such anomalies arise with "rather big" jugs; this tiny example shows they can appear early too.

## The triangular picture

Because `x + y + z` is fixed, a triple can be drawn as one point in an equilateral triangle: move toward one corner and the amount in that jug grows. The page calls these [barycentric coordinates](wiki:Barycentric_coordinate_system). A basic pour is a little inverted V in the picture, and the modular argument above says that repeating it walks the line `z = const` through every possible remainder before returning to the start.

:::tip
Try sizes 4, 6 and 10 with a target of 5. Then try 1, 1 and 5 with a target of 2. Why do neither work, for different reasons?
:::
