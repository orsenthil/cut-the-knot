---
game: Let a sequence of random map choices draw a fractal shape.
howToPlay: Pick a system, press Start and watch the picture build up. Clear and choose another to compare.
---

A handful of shrinking maps, chosen at random, can trace out an intricate shape with no jagged edges anywhere in the rules.

## The chaos game

An [iterated function system](wiki:Iterated_function_system) is a finite set of [contractions](wiki:Contraction_mapping). Starting from any point, repeatedly apply a randomly chosen map and plot where you land. The orbit converges to the attractor: the unique set that is the union of its own images. The probabilities affect how evenly the picture fills in, not the attractor itself.

## Affine maps

Each map here is affine: `(x,y) → (ax + by + e, cx + dy + f)`. Three examples are provided — the Sierpinski gasket, a square and Barnsley's fern. The logic test checks the maps on known points, that they are non-expanding, and that a long chaos-game orbit stays bounded inside the attractor's box.

:::tip
Compare the gasket and the square. What does changing the number of maps do to the picture?
:::
