---
game: "This is a picture, not a game: two slanted boxes share the same bottom edge, but lean different ways."
howToPlay: Drag the dots sideways along the top and bottom rows, or focus a dot and use the left and right arrow keys. Tick “Colorful” to see the matching pieces.
---

Two [parallelograms](wiki:Parallelogram) stand on the same base AB, one leaning right and one leaning left, with their tops on the same row. They look quite different, yet they cover exactly the same amount of space — and the steps drawn up their slanted sides show the pieces that make them match.

## Same base, same height

The [area](wiki:Area) of a parallelogram is one side times the distance straight across to the parallel side opposite it:

> `Area = base &times; height`

Here the base is AB for both shapes, and the height is the distance between the bottom row and the top row. Sliding a top sideways along its row changes the lean, but it changes neither the base nor that distance — a [shear](wiki:Shear_mapping) leaves the area alone. So both parallelograms always have area `|AB| &times; height`, whatever the slants. Drag A and B until the base is tiny and both areas shrink together; the status line shows the two numbers staying equal.

## Climbing the staircase

From one end of the base, a line parallel to one slant crosses to the other slant; then a rung parallel to the base crosses back, and the climbing repeats. Every rung is exactly one base wide — parallel to AB and the same length as AB — because the two slanted sides it joins are themselves just the base slid along. The steps land at equal intervals up the slants, apart from a shorter last piece where the staircase reaches the top side. The two staircases step together: neither side has a staircase while the other has none, and their step counts differ by at most one.

Nothing is drawn when the very first crossing already falls past the top edge, or when the two slanted sides run parallel. Parallel slants mean the tops lean by the same amount, so the two parallelograms are then exactly the same shape in the same place. In those cases the areas are still equal; there is simply no staircase to climb.

## Matching pieces

Tick “Colorful” and the staircases shade the strips they cut off in each parallelogram, as [triangles](wiki:Triangle) and four-sided pieces. Pieces shaded with the same colour on the two sides have the same area, and the two shaded strips have the same total area. That is the picture's way of showing the two shapes can be cut up and reassembled into each other: in the language of dissections they are [equidecomposable](wiki:Equidecomposition).

This staircase is generous with pieces. Shorten the base while keeping the difference between the two leans, and the steps get smaller and more numerous — yet the area argument above needs no steps at all. When the leans match, the two parallelograms coincide, so no cutting is needed.

## Equal area is enough

Matching bases are a convenience of this picture, not a requirement in general. The [Wallace–Bolyai–Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem) says any two polygons of equal area can be cut into finitely many pieces that reassemble into each other — the bases do not have to match. What the shared base buys here is that every rung of the staircase is exactly one base long, so the steps on the two sides line up in size as they climb.

:::tip
Try this: drag A and B very close together, then drag D and E far apart. Count the tiny steps — and watch the area in the status line stay the same for both shapes.
:::
