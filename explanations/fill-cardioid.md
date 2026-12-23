---
game: Paint circles from points on a black circle and see what shape they make together; there is nothing to win or lose.
howToPlay: Drag round the black circle (or Tab to the yellow dot and use the arrow keys). Press far away from the black circle to wipe the picture.
---

Every red circle follows one rule: its centre `T` is on the black circle and it passes through the fixed point `A`. No circle is heart shaped, yet together they fill a [cardioid](wiki:Cardioid) with its sharp point at `A`. The curve that all of them touch is called their [envelope](wiki:Envelope_(mathematics)).

## How far a circle reaches

Stand at `A` and look in the direction `f`, measured from the line that runs from the black circle&rsquo;s centre out through `A`. Let the black circle have radius `R`, and let `T` be at the angle `t` round it. Along your line of sight, the red circle about `T` ends at the distance

> `2R (cos(t &minus; f) &minus; cos f)`

(when that number is negative, the circle lies behind you in this direction). The only part that depends on `t` is `cos(t &minus; f)`, which is never more than 1 and equals 1 when `t = f`. So the farthest any circle gets is

> `r = 2R (1 &minus; cos f)`,

the [polar equation](wiki:Polar_coordinate_system) of a cardioid. No circle sticks out past this curve, and the circle with `t = f` reaches it.

## A mirror in the tangent

Where does the circle about `T` touch the heart? At the mirror image `M` of `A` in the [tangent](wiki:Tangent) to the black circle at `T`. A mirror keeps distances, so `TM = TA`. This is also the point traced by a second circle of radius `R` rolling round the black one.

The original explanation notes that the whole stretch from `A` to `M` lies inside the circle about `T`, so the circles leave no gaps in the heart. That is right, and it is half of the story; the reach formula above supplies the other half, that nothing spills over.

## The size of the heart

The heart is `4R` long from its point at `A` to its far side, its edge is exactly `16R` long, and its [area](wiki:Area) is `6&pi;R&sup2;`: six black circles. Notice that `&pi;` drops out of the length of the edge.

## Whole units on the board

The picture places each centre on whole units and cuts the radius to a whole number, as the original did. Here `R` is 61 units: each red circle misses `A` by less than one unit, and none reaches as much as three units past the ideal heart. A quick drag also leaves gaps between circles; go round again, slowly, to fill them.

:::tip
Turn on the heart outline, then paint just a few circles far apart. Can you say, before painting it, where the next circle will touch the dashed line?
:::
