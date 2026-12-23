---
game: "Join up the polygon's corners and the dots inside it with straight lines that never cross, until no more will fit."
howToPlay: Drag from one dot to another, or tap one dot and then the other. Press Take back to undo a line, and Reset for a fresh picture.
---

Bogomolny's page sets this as an experiment, like [diagonal counting](wiki:Polygon) with extra dots thrown inside the polygon. Join the points up without crossings, in any order you like, and the finished picture always has the same two numbers: with `N` corners and `M` dots inside there are `K = N &minus; 2 + 2M` [triangles](wiki:Triangle) and `S = N &minus; 3 + 3M` segments you drew. Both counts follow from counting the same finished picture in two different ways.

## Counting the angles

When no more segments fit, the polygon has been cut into triangles. Say there are `K` of them. Their angles add up to `180&deg; &times; K`. Count the same angles a different way: inside each corner of the polygon they add up to `180&deg; &times; (N &minus; 2)`, and around each inside dot they make a full turn, `360&deg; &times; M`. So

> `180K = 180(N &minus; 2) + 360M`, that is `K = N &minus; 2 + 2M`.

The starting board here, a pentagon with 2 dots inside, ends with 7 triangles however you play it.

## Counting the sides

The `K` triangles have `3K` sides between them. The `N` sides of the polygon belong to just one triangle each; every other side is shared by two triangles, and those shared sides are exactly the segments you drew. So `3K = N + 2S`, giving

> `S = (3K &minus; N) / 2 = N &minus; 3 + 3M`.

The same answer falls out of [Euler's formula](wiki:Euler_characteristic) `V &minus; E + F = 2` for a drawn network: `V = N + M` points, `E = N + S` edges including the polygon's sides, and `F = K + 1` faces counting the outside.

## Why the order cannot matter

A drawing you cannot extend further is a [triangulation](wiki:Triangulation_(geometry)): any face with four or more corners would leave room for one more diagonal inside it, so every face is a triangle. That is why bad luck cannot strand you &mdash; greedy drawing always ends at the same two numbers. Drawing a segment that is already there counts as crossing itself, so a repeat is refused with the &ldquo;segments should not cross&rdquo; message.

:::tip
Try predicting before you draw: with no inside dots (`M = 0`) you need `N &minus; 3` segments &mdash; the diagonal count. Each inside dot you add costs exactly 3 more segments and makes 2 more triangles. What happens at `N = 4, M = 20`?
:::
