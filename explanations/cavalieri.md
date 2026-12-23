---
game: Two stacks of coloured strips sit between the same two lines; drag them and see that both stacks always cover the same space.
howToPlay: Drag the dots on the right to change a strip, or slide a strip on the left. Use the buttons to pick a strip and the arrow keys to nudge it; change the options to see what stays the same.
---

Nothing here is added or taken away. Every strip in one stack has a partner of exactly the same length in the other stack. Move them as you like and the two stacks still cover the same space — that surprising fact is the whole idea.

## Same height, same slices

[Cavalieri's principle](wiki:Cavalieri%27s_principle) says that two figures between the same parallel lines are equal in [area](wiki:Area) if every line drawn across them at the same distance from the parallels cuts equal lengths. Our stacks have a strip at each height, and each pair of strips is the same length, so the principle applies strip by strip. The logic test checks this for every number of strips from 5 to 100, in both directions, for thousands of drags: the two areas always match.

## Moving pieces does not change area

Dragging a dot on the right changes one strip's length, and the matching strip on the left is given that same length. Sliding a strip on the left only moves it sideways — its length stays put. A stack's area is just the sum of its strip lengths (their height is shared), so if every pair agrees, the totals must agree too. Changing the number of strips, flipping the direction and showing the guide lines never break this; the test verified each of those options as well.

## From strips to the sphere

The page's grand example puts a cone inside a cylinder of height and radius `r`. At height `y` the cone's slice has area `&pi;y&sup2;`, the cylinder's is `&pi;r&sup2;`, so the ring left over is `&pi;(r&sup2; &minus; y&sup2;)`. By the [Pythagorean theorem](wiki:Pythagorean_theorem) a hemisphere's slice there has radius `&radic;(r&sup2; &minus; y&sup2;)` and area `&pi;(r&sup2; &minus; y&sup2;)` — identical. Equal slices at every height give equal [volumes](wiki:Volume): cylinder minus cone equals hemisphere. Since the cone is `1/3` of the cylinder, the hemisphere is `2/3` of it and the sphere is `4/3` of it, namely `4/3 &pi;r&sup3;`. The logic test checked every one of these formulas and added up the slices numerically: the page's claims are correct. This slicing idea grew into [integral calculus](wiki:Integral_calculus).

:::tip
Try dragging one bar far to one side, then raise the strip count to 100. Can you still find the odd strip out?
:::
