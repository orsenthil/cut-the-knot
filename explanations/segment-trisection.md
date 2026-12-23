---
game: Slide the ringed dot T along one side of the triangle and watch how two inside lines cut the thick line into three pieces.
howToPlay: Drag T or a corner, or pick one with the Tab key and use the arrow keys. Tick the boxes to see letters and a hint.
---

Draw the two [medians](wiki:Median_(geometry)) `AM<sub>a</sub>` and `BM<sub>b</sub>`, from `A` and `B` to the midpoints of the opposite sides. Through `T` on `AB`, the line parallel to `BM<sub>b</sub>` meets `AC` at `D`, and the line parallel to `AM<sub>a</sub>` meets `BC` at `H`. The medians cut `DH` at `E` and `F`:

> `DE = EF = FH`

The original page names the two medians and then says that `D` and `H` lie on `AC` and `BC` &ldquo;respectively&rdquo;. Taken in that order the pairing is backwards: the line parallel to `AM<sub>a</sub>` would give `D`, which then falls outside the side `AC`, and the thirds are lost. The pairing above is the one the applet draws and the proof uses.

## A small copy of a big triangle

The medians meet at the [centroid](wiki:Centroid) `G`, one third of the way along each from the midpoint: `GM<sub>b</sub> = BM<sub>b</sub> / 3`. Now shrink triangle `ABM<sub>b</sub>` towards `A` until `B` lands on `T`. Since `TD` is parallel to `BM<sub>b</sub>`, the copy is triangle `ATD`: the two are [similar](wiki:Similarity_(geometry)). The point `G` goes to the point `K` where `AM<sub>a</sub>` crosses `TD`, so

> `DK = DT / 3`

## From TD across to DH

`KE` is part of `AM<sub>a</sub>`, so it is parallel to `TH`. That makes triangle `DKE` a copy of triangle `DTH`, one third the size: `DE = DH / 3`. The same argument from `B`, using the point `L` where `BM<sub>b</sub>` crosses `TH`, gives `FH = DH / 3`. What is left in the middle, `EF`, is the last third.

## The two ends of the base

The page lets `T` be any point of the base, but at the two ends the statement needs care. With `T` at `A`, the point `D` is `A` and `H` is `M<sub>a</sub>`: the segment `DH` *is* the median from `A`. That median no longer crosses it at one point, so there is no `E`; only `F`, which is now `G`, marks a third. At `B` the same happens the other way round. For every `T` strictly in between, both medians cut `DH` and the three pieces are equal. And if the three corners are in one line there is no triangle and nothing to cut.

## What moves and what stays

Stretching or slanting a picture keeps parallel lines parallel, midpoints in the middle and ratios along a line unchanged. Such an [affine map](wiki:Affine_transformation) turns any triangle into any other, which is why the shape of the triangle never matters. As `T` goes from `A` to `B`, `D` runs steadily from `A` to `M<sub>b</sub>`, `H` from `M<sub>a</sub>` to `B`, and `E` slides along `AM<sub>a</sub>` from the middle of `AG` to `G`. The length of `DH` changes; the thirds do not. The segment `DH` passes through `G` only when `T` is at an end, and `TKGL` is always a [parallelogram](wiki:Parallelogram).

:::tip
Put `T` in the middle of `AB`. `DH` looks parallel to the base: compare the length of `EF` with the length of `AB`.
:::
