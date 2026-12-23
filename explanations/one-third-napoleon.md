---
game: Move the three corners and watch three small triangles and a centre triangle follow them; there is nothing to win.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show names, equal marks, the green angles or the right-angle hint, and press Reset to start again.
---

Divide each side of a triangle into three equal parts and build a small [equilateral triangle](wiki:Equilateral_triangle) on the middle part. The three new tips look as if they belong to a much bigger construction — and they do. Drag any corner: the green triangle stays equilateral.

## Building on the middle thirds

On side `AB`, let `K` be one third of the way from `A` to `B` and `L` two thirds of the way. The applet puts the tip `F` at `rotate(L, K, 60°)`: turn `K` around `L` by 60 degrees. It does the same on `BC` (points `P, Q`, tip `G`) and on `CA` (points `M, N`, tip `D`). The applet names the tips `A', B', C'`; the page calls them `G, D, F`. Tick *premise* to see that the three pieces of each side and the two sloping sides of each small triangle are all one third of the big side.

## Why the tips are Napoleon's triangle

Build a full-size equilateral triangle on the whole side `AB` and take its [centroid](wiki:Centroid). A 60-degree turn `R` obeys `R + R⁻¹ = I`, so that centroid is `(A + 2B + R(A − B))/3` — exactly the tip `F` computed above. The same identity holds on the other two sides. So the three tips are the centres of the full-size triangles, and by [Napoleon's theorem](wiki:Napoleon%27s_theorem) they always form an equilateral triangle. The logic test checked this identity on 700 triangles: every tip matched its centroid to better than 10⁻⁹ of a side length.

## Outward, inward and the areas

Writing `a, b, c` for the sides of `ABC` and `S` for its [area](wiki:Area), the page gives `DF² = (a²+b²+c²)/6 + (2√3/3)S` for triangles drawn outwardly. Turning them the other way replaces the `+` with `−`; both still give an equilateral triangle. Since an equilateral triangle has area `(√3/4)·side²`, subtracting the two areas gives exactly `S` — the difference between the two Napoleon triangles is the original triangle. The test confirmed all of this, including `AF² = c²/3`, the two right angles in the hint, and the area identity, on all 700 triangles.

## What is different here

Other Napoleon applets build equilateral triangles on the *whole* sides and draw their centres. This one builds them on the middle thirds and draws their *tips* — which happen to land on precisely those same centres. The live cut-the-knot page now gives the explanation as text only; an [archived copy of the original page](https://web.archive.org/web/20100101181148/http://www.cut-the-knot.org/Curriculum/Geometry/OneThirdNapoleon.shtml) shows two copies of the Java applet, one with names hidden and one with names shown. This port follows the named copy and lets you switch every overlay on and off.

:::tip
Tick *statement* to see the three equal angles, then tick *premise* and *hint* and drag `A` close to `B`: which parts of the picture stay equal?
:::
