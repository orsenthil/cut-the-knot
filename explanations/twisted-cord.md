---
game: "This is a picture, not a game: short strokes that seem to twist like cords, though every stroke is straight up and down."
howToPlay: Drag the two dots under the picture, or use the sliders, to change the cords and the steps. Tick Cheat or Alternate to change the twist.
---

Look along one white strip: the little black strokes seem to lean and twist, so the strip looks like a rope. Nothing leans. Every stroke is drawn straight down, and the cords are exactly [parallel](wiki:Parallel_(geometry)).

## Every stroke is vertical

This is an [optical illusion](wiki:Optical_illusion): what you see (twisted cords) and what is drawn (vertical strokes) disagree. Inside one *bob* there are `NSteps × StepW` strokes. Each next stroke sits one pixel further along and one `StepLen` further down, so the stroke ends climb a staircase. Your eye reads that staircase of ends as a twisting rope, even though each stroke itself never tilts.

## Why the staircase fools you

It belongs to the same family as the [café wall illusion](wiki:Caf%C3%A9_wall_illusion): local edges push your sense of direction around, and the global picture inherits the error. Cord `i` also starts `2i mod (NSteps + 1)` steps out of phase with the others, and the strips are spread evenly across the width — `left = (width − NLines × NSteps × StepW − gap × (NLines − 1)) / 2` in whole-number arithmetic. The regular spacing and the marching phases are what make the separate staircases line up into one rope.

## Cheat and Alternate

*Alternate* simply walks the even-numbered cords the other way, starting at the right edge of their strip instead of the left. *Cheat* is the giveaway: on one bob of each cord (tinted red here so it can be found) the strokes shorten by `2 × StepLen` on each row — `(2·NSteps − 1)·StepLen`, then two less, and so on — so the twist locally unravels and you can see the strokes were straight all along. The highlighted bob is tinted red; everything else is black.

## Why the claim is literally true

“The parallel lines do not often look parallel.” They *are* parallel: at every setting all strokes are vertical, the strips are evenly spaced and centred, and each cord covers the canvas. At the largest settings all together the whole-number arithmetic makes the strips wider than the canvas and they overlap, but the strokes stay vertical. That it *looks* false is your visual system, not the drawing.

:::tip
Tick Cheat, then drag Step length slowly: the red bob jumps to a new place each repaint. Then tick Alternate and watch the even cords twist the other way.
:::
