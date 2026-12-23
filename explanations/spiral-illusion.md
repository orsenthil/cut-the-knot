---
game: "This is a picture that tricks your eyes, not a game: its rings are real circles, but they look like twisting spirals."
howToPlay: Slide the bars to change the rings and watch what your eyes see; press Trace circles to check the shape.
---

Your eyes report spirals, but there is not a single spiral-shaped piece in the picture. The idea is due to the Japanese psychologist [Akiyoshi Kitaoka](wiki:Akiyoshi_Kitaoka).

## Only circles

Every ring lies between two [concentric](wiki:Concentric_objects) circles. The outer ring starts at radius `131`, and each next one is one ring width smaller. A ring is cut into `2N` equal arcs coloured black, white, grey, black, white, grey, and so on. The slider moves in steps that make `2N` a multiple of `6`, so the three colours always close up with no seam. Press *Trace circles* to lay a true circle along one ring of each band.

## Where the stripes come from

Each ring is turned against the one outside it by `0.92` of an arc. So a black piece has another black piece just inside it, a little further round. After `k` rings:

> `turn = 0.92 &middot; k &middot; &pi; / N` and `radius = 131 &minus; width &middot; k`

The radius falls steadily as the angle grows, which is the rule of an [Archimedean spiral](wiki:Archimedean_spiral). These spiral stripes really are there, in the colours. A stripe leans away from the circle by an angle with `tan &alpha; = width &middot; N / (0.92 &pi; r)`: in the opening picture about `25&deg;` at the outer edge and `37&deg;` at the inner edge of the first band. The next band turns the other way, so its stripes lean the opposite way. It is not an exact mirror image, though: a mirror would also swap black and grey.

## What your eyes add

The trick is that the eye follows the slanting stripes and lets them drag the edges of the rings along, much as in the [Fraser spiral illusion](wiki:Fraser_spiral_illusion). The original page says that, depending on the settings, spirals may seem to interlock, concentric circles may seem shifted against each other, and pieces may seem to move, as in its Revolving Circles illusion. Those are statements about what a viewer sees, so no calculation can prove them; try the sliders and judge. What can be checked is the drawing: every corner of every piece lies on a circle about the one centre, and nothing in the picture moves unless you change it.

## When the rings run out of room

With many wide rings the radius reaches zero and goes negative. A slightly negative radius draws a ring flipped through the middle, on top of earlier ones; the pattern looks the same because half a turn is `N` pieces, a multiple of three. Further in, the original Java applet drew nothing, and further still its drawing loop went wrong: it counts upward while waiting to reach a negative number. Reading its code, about `69%` of all slider settings would leave it stuck. This port draws what the applet could draw, leaves the other rings out, and says how many under the picture. One more oddity: the applet opened with ring width `4` while its width scrollbar stood at `3`. Here the picture opens with `4` and the slider agrees.

:::tip
Keep your eyes on the centre and move your head closer and farther. Then make the pieces as few as they go: when does the spiral stop fooling you?
:::
