---
game: "Move the three corners of a triangle and watch Morley's lines and a cardioid follow them."
howToPlay: "Drag a corner, the cardioid's centre or its cusp, or focus a dot and use the arrow keys. Tick the boxes to show axes, trisectors, extended sides and spurious lines."
---

Morley's famous triangle is only the visible tip of a wider picture. This is the last column of Bogomolny's series: instead of one small triangle, it draws the lines that can centre a cardioid touching all three sides.

## Reflections and cube roots

A [line](wiki:Line_segment) can be recorded by reflecting the origin in it. If that reflected point is `S = x + iy`, the line's "turn" is `A = S / conj(S)`, a [complex number](wiki:Complex_number) on the unit circle. Morley's formula for the centre of a [cardioid](wiki:Cardioid) tangent to three lines involves cube roots of those three turns. A cube root is not unique: multiplying by `exp(2&pi;i/3)` gives another. The three choices for each side make nine perpendicular bisectors, the axes of the 3-line.

## Nine lines, twenty-seven triangles

The nine axes fall into three groups of three parallel lines, with directions `60&deg;` apart. Choose one line from each group and they meet in an equilateral triangle; with three choices in each group there are `3 &times; 3 &times; 3 = 27` such triangles. The article notes that an earlier count of 18 was a mistake. Our check builds all 27 intersections on 124 different triangles and measures the sides: every triangle is equilateral to within `10<sup>-7</sup>` of its side length.

## Real and spurious trisectors

Where two sides meet, the cube-root ambiguity also produces lines besides the ordinary [trisectors](wiki:Angle_trisector). The six inner segments join a corner to a Morley point; three outer lines per corner use `(&pi; &minus; A)/3`; and the spurious set adds nine lines per corner at third-angle steps plus `120&deg;` turns. The applet shows these extra lines because the cubic equation cannot tell the true roots from the spurious ones.

## What the check confirms

The page's general count says an `n`-line has `n<sup>n&minus;2</sup>` families of `n` axes, so `n<sup>n&minus;1</sup>` lines in all: for `n = 3` that is `3` families of `3`, or `9` axes. A second transcription of the applet's own Java geometry agrees with this port on every configuration tested, including the cardioid outline. Two tiny edge cases follow the applet rather than ideal geometry: a nearly vertical side takes the applet's special reflection branch, and a cardioid whose cusp reaches its centre is drawn as a single point instead of dividing by zero.

:::tip
Tick Axes and Trisectors together. Drag one corner until the triangle is very skinny: the three families stay parallel and 60&deg; apart, and all 27 small triangles stay equilateral.
:::
