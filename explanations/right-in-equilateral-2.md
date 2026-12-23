---
game: Slide the point P and find out what stays the same about the shaded triangle ADE.
howToPlay: Drag P along the bottom line, or select it and press the left and right arrow keys. Tick &ldquo;hint&rdquo; to see extra lines.
---

The problem, from a 1980 olympiad in the Soviet Union: `ABC` is an [equilateral triangle](wiki:Equilateral_triangle), and a line parallel to `AC` meets `AB` at `P` and `BC` at `M`. So `BMP` is equilateral too. `D` is its centre and `E` is the midpoint of `CP`. What are the angles of `ADE`? The triangle sits askew and changes size as `P` moves, yet the answer never changes.

## A second small triangle

Tick the hint. Triangle `CQN` is `BMP` given a half turn about `E` (a [point reflection](wiki:Point_reflection)): `P` goes to `C`, `M` to `Q` and `B` to `N`. The centre `D` goes to the centre `F` of `CQN`, so `E` is the midpoint of `DF`. The page says it another way: `CF` is parallel and equal to `DP`, so `CFPD` is a [parallelogram](wiki:Parallelogram), and its diagonals cut each other in half.

## A turn of 60 degrees about A

Compare triangles `ABD` and `ACF`. Here `AB = AC`, `BD = CF`, and with `P` between `B` and `A` the angles `ABD` and `ACF` are both `30&deg;`. So the triangles are [congruent](wiki:Congruence_(geometry)). A turn of `60&deg;` about `A` takes `AB` to `AC`, and so takes `AD` to `AF`. That makes `ADF` equilateral. `ADE` is exactly half of it:

> `angle A = 30&deg;, angle D = 60&deg;, angle E = 90&deg;`

This proof is credited on the page to Narcyz R. Babnis.

## Checking the page, even past the ends

The applet lets `P` slide beyond `B` and beyond `A`. Checked all along that slide, the `30&deg;, 60&deg;, 90&deg;` answer holds everywhere, but one step of the page's proof does not: when `P` is past `B`, the angles `ABD` and `ACF` are both `150&deg;`, not `30&deg;`. They are still equal, so the triangles are still congruent. With `P` exactly on `B`, those angles do not exist and the parallelogram is squashed flat, but `E` is still the midpoint of `DF`.

The size of the triangle does change. If `BP = u &times; BA` (with `u` negative past `B`), then `AD&sup2; = AB&sup2; &times; (1 &minus; u + u&sup2;/3)`. The smallest `ADE` comes when `u = 1.5`, and there `AD` is half of `AB`.

:::tip
Before ticking the hint, drag `P` slowly and guess the three angles. Then find where the shaded triangle looks smallest.
:::
