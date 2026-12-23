---
game: "This is a picture to explore, not a game to win: a triangle is turned half-way round a centre point, and three parallel lines through the turned corners meet the sides."
howToPlay: Drag the triangle corners, the centre point, or the dot on the small circle at the top right. Tick the boxes to show or hide the parallels, the joined-up line, the names and the helper points.
---

Take any triangle `ABC` and any point `P`. Turn the triangle by a half turn about `P` to get a second triangle `A′B′C′`. Draw a line through each of `A′`, `B′` and `C′`, all three lines parallel to each other. The line through `A′` meets sideline `BC` at `X`, the line through `B′` meets `CA` at `Y`, and the line through `C′` meets `AB` at `Z`. However you drag the picture, `X`, `Y` and `Z` stay on one straight line. This holds only when the triangle is genuine (its corners are not on one line) and the chosen direction is parallel to none of the sidelines; a parallel direction sends the meeting point off to infinity, so it is not in the picture at all.

## A half turn about P

A [point reflection](wiki:Point_reflection) in `P` sends each point `Q` to the point `Q′` with `P` as the midpoint of `QQ′`: in coordinates, `A′ = 2P − A`, and likewise for `B′` and `C′`. A half turn preserves lengths and flips directions, so `A′B′C′` is congruent to `ABC` with each side parallel to the matching side: `A′B′` is parallel to `AB`, and so on. The dashed joins `AA′`, `BB′` and `CC′` on the board all pass through `P`.

## Heights that cancel

Three points on the sidelines of a triangle are [collinear](wiki:Collinearity) exactly when a product of directed-segment ratios equals 1, by [Menelaus' theorem](wiki:Menelaus%27_theorem): for `X` on `BC`, `Y` on `CA` and `Z` on `AB`, the condition is `(XB/XC) · (YC/YA) · (ZA/ZB) = 1`, with directed segments. The heights proof computes each ratio. Draw an axis through `P` across the parallels (perpendicular to them will do) and give every point a height `t` measured along that axis from `P`. Sliding along one of the parallels does not change height, and reflection in `P` negates height, so `t_X = t_A′ = −t_A`, and likewise `t_Y = −t_B` and `t_Z = −t_C`. Along any one sideline, directed ratios are ratios of height differences, so

> `XB/XC = (t_B − t_X)/(t_C − t_X) = (t_B + t_A)/(t_C + t_A)`

and cyclically `YC/YA = (t_C + t_B)/(t_A + t_B)` and `ZA/ZB = (t_A + t_C)/(t_B + t_C)`. Multiplying the three, every height sum appears once on top and once underneath, so the product telescopes to 1. That is exactly Menelaus' condition, so `X`, `Y` and `Z` lie on one line — the red line on the board.

## The helper line through C

Tick "Show extras" to see a second route to the same fact. Draw the line through `C` parallel to the three parallels; it meets `BA′` at `N`, `AB′` at `K` and `A′B′` at `Z′`. The point `Z′` is the reflection of `Z` in `P`: reflecting sends the line `AB` to `A′B′` and the parallel through `C′` to the parallel through `C`, so it sends their meeting point `Z` to `Z′`. Reflection reverses directed segments, so `B′Z′ = −BZ` and `A′Z′ = −AZ` as directed segments along the two parallel sidelines, giving `B′Z′/A′Z′ = BZ/AZ`. Drag `P` with the extras showing and watch `Z` and `Z′` stay opposite ends of a segment centred on `P`.

## Seven lines touching one conic

There is an even stronger fact hiding in the picture: one [conic](wiki:Conic_section) — a curve of the ellipse, parabola or hyperbola kind — can be tangent to all three sidelines of `ABC`, all three sidelines of `A′B′C′`, and the line `XYZ` at the same time. Seven lines in general position touch no single conic like that, so the half-turn symmetry linking the two triangles is doing real work: it makes the six sidelines share a tangent conic, and then forces the line through `X`, `Y` and `Z` to touch the same conic as well.

:::tip
Park the centre `P` on the sideline `BC` itself, then drag the direction dot slowly round its circle: `X`, `Y` and `Z` sweep around, but the red line keeps passing through all three.
:::
