---
whatItShows: Circles sit in a row between two curved arcs and a straight base.
howToPlay: "Drag the two end dots to change the arcs, tick \"names\" to label the points, and choose Gothic arc or arbelos. Press Reset to start again."
---

The little circles look as if they were chosen one at a time by eye. In fact their sizes follow one simple rule, and the rule makes several right triangles with whole-number sides appear for free.

## The curve and the chain

The Gothic arc `OBC` is made from two arcs of the same radius, one centred at `O` and one at `B`. Each circle in the picture touches the semicircle on `OB`, the Gothic arc, and the circle before it. The first two are called `K` and `P`; the applet builds seven circles in all. Its Apollonius calculation picks the tangent circle that stays inside the gap, and the test checks those tangencies for every drawn circle.

## The arbelos in disguise

The same chain sits inside an [arbelos](wiki:Arbelos), the shape bounded by three touching semicircles. Write `R` for the radius of the large semicircle and take the small radius as `r = 1`. The radius of the `n`-th circle is

> `R<sub>n</sub> = Rr / (r<sup>2</sup> + r + n<sup>2</sup>) = R / (2 + n<sup>2</sup>)`

So `R<sub>1</sub> = R/3` and `R<sub>2</sub> = R/6`, and their sum is `R/2 = OD`. That is why `KP` is parallel to the base and `P` lies directly above `D`, the midpoint of the right semicircle. Dividing by `OD` gives `R<sub>n</sub>/OD = 2/(2+n<sup>2</sup>)`: a rational number for every `n`. The logic test checks this exactly for `n` up to 60.

## Right triangles for free

Let `P<sub>n</sub>` be the point directly below the `n`-th centre. Pappus' chain gives `O<sub>n</sub>P<sub>n</sub> = 2nR<sub>n</sub>`, while the page's other two lengths are

> `DP<sub>n</sub> = (n<sup>2</sup> &minus; 4)R / [2(2 + n<sup>2</sup>)]`
> `DO<sub>n</sub> = (n<sup>2</sup> + 4)R / [2(2 + n<sup>2</sup>)]`

Multiply the three sides by `2(2+n<sup>2</sup>)/R` and they become `n<sup>2</sup>&minus;4`, `4n`, `n<sup>2</sup>+4`. Since `(n<sup>2</sup>&minus;4)<sup>2</sup> + (4n)<sup>2</sup> = (n<sup>2</sup>+4)<sup>2</sup>`, every `DP<sub>n</sub>O<sub>n</sub>` is a [Pythagorean triple](wiki:Pythagorean_triple). The test verifies that integer identity for `n` up to 200. The page's three named cases all check out: `ODP` is 3-4-5, `n = 6` gives 24, 32, 40 over 76, and `OP<sub>3</sub>O<sub>3</sub>` is 6, 8, 10.

## The one-pixel quirk

The original applet puts the point `O` two pixels off centre and inflates each neighbour circle by one pixel before solving for the next one. Its drawn radii therefore drift slightly below the ideal fractions: in the default 500 by 400 picture they are 73.27 and 36.14, while `R/3 = 73.33` and `R/6 = 36.67`. The formulas above are exactly true of the ideal chain the page describes, not of those buffered pixels. This page keeps the applet's construction in its drawing and tests both pictures separately.

:::tip
Try dragging `B` towards `A`: the whole chain shrinks, but each radius stays the same fraction of `OD`. Then switch to the arbelos view and look for the 3-4-5 triangles without the Gothic arcs.
:::
