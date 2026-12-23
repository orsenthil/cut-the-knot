---
game: "This is a picture, not a game: three little triangles inside a big one become equal only when the inner point sits at the special middle spot."
howToPlay: Drag A, B, C or the inner point O, or focus a point and use the arrow keys (Shift for bigger steps). Tick Names to see the letters and, when O reaches the ring, tick Hint for the proof.
---

Draw three lines through an inner point O, each parallel to a side of the triangle, and three small corner triangles appear. The page asks when those pieces have the same size; the surprising answer is one particular point. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParaInTriangle.shtml) now embeds a GeoGebra model, but an Internet Archive snapshot from 2010 embeds the Java applet ParaInTriangle (450 &times; 400, with `show=1`) whose rules and controls this port follows.

## The three corner areas

Let the line through O parallel to BC meet AB at L, the one parallel to CA meet BC at M, and the one parallel to AB meet AC at N. Give O [barycentric coordinates](wiki:Barycentric_coordinate_system) `a, b, c` with `a+b+c=1`, and call the big triangle's [area](wiki:Area) `S`. Then the page's algebra gives

> `Area(BOL) = ac&middot;S`
> `Area(COM) = ab&middot;S`
> `Area(AON) = bc&middot;S`

For a point strictly inside the triangle all three of `a, b, c` are positive, so `ab = ac = bc` happens exactly when `a = b = c = 1/3`. That is the [centroid](wiki:Centroid). The logic test checked the three formulas on a lattice with denominator 21 (190 interior points) and on more than 4,000 random triangles; the worst relative error was below `1e-8`. Equal areas occurred only at the centroid. There is one boundary exception the page's word "inside" rules out: at a vertex two coordinates are zero, so all three products are zero although the point is not the centroid.

## What the hint shows

Extend OL until it meets AC again at L'. The line LL' is parallel to BC, so the triangles BOL and COL' have equal altitudes; the page concludes that `OL = OL'` once their areas match, putting O on the [median](wiki:Median_(geometry)) from A. The same argument at the other two corners puts O on all three medians. The logic test confirmed the intermediate identity `Area(COL') = ab&middot;S` over thousands of pictures and checked that at the centroid O is the midpoint of LL', MM' and NN', and that `OL = OL'` exactly when `b = c`. The applet enables its Hint checkbox only while O is within two board units of the target; the hint then shades O-L'-C, O-M'-A and O-N'-B, the three triangles in the page's proof.

## Two faithful quirks

The applet measures its areas with [Heron's formula](wiki:Heron%27s_formula), which ignores orientation. Drag O outside the triangle and its recorded coordinates can still all be positive; then drag a corner and O jumps to that barycentric spot instead of staying where you left it. Its "inside" test is also loose: each coordinate must lie between 0 and 1 but their sum only has to stay below 1.05. The port keeps both behaviours, and guards the collapsed-triangle case where Heron's denominator is zero. The old page also showed names by default only in its second copy of the applet; the first copy left them off. This port starts with names on, as in the proof copy.

:::tip
Try this: drag O onto the ring, tick Hint, then drag A or C. Watch O stay at the same mix of the three corners while the target moves with the triangle.
:::
