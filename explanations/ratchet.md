---
game: Two staircases both slide downhill, yet together they lift a ball up. Watch how.
howToPlay: Press Go. Pick one staircase or both, and Fast or Slow, to compare.
---

Two plates shaped like staircases move side by side. Each one, watched alone, moves downhill. Yet a ball passed between them climbs. This is the [ratchet effect](wiki:Brownian_ratchet), the mechanical picture behind Parrondo's paradox.

## Two downward motions

Call one step the distance `D` along the slope. The plain staircase slides down `D/30` every frame, so `0.8 D` in 24 frames. The flashing one slides the same way, and on top of that, for 12 frames it climbs one whole step while sliding half a tread sideways, then for 12 frames drops back. Over 24 frames it too ends `0.8 D` lower. Choose Regular or Flashing alone and the ball goes down.

## Passing the ball

With Both, the flashing staircase carries the ball while it climbs and hands it to the plain one at the top of the climb. While the flashing staircase drops back, the plain one carries the ball down, only `12/30 = 0.4 D`. Then the flashing one takes it back. Per cycle of 24 frames the ball gains `D &minus; 0.4 D &minus; 0.4 D = 0.2 D` on the screen: up, although each plate went down. The logic test follows the ball frame by frame and finds exactly this rise in every cycle, and exactly `0.8 D` down for each staircase alone.

## Why it is not magic

The trick is in the timing. The ball always rides the staircase that is moving the right way at that moment, and the sideways slide makes the hand-over possible: the treads of both plates lie on the same line, so the ball can step from one to the other. Two losing games played alternately can win in just the same way: see [Parrondo's paradox](wiki:Parrondo%27s_paradox).

:::tip
Run Both on Slow and read the line under the picture: the ball changes hands every 12 frames. Then try Flashing alone.
:::
