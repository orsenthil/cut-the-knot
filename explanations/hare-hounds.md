---
game: "three hounds hunt a hare. The hounds win if the hare can't move; the hare wins by slipping past them all."
howToPlay: click one of your animals (the hounds are marked H, the hare has ears), then the spot to move it to. Hounds can never go left, and if they only go up and down ten times in a row, the hare wins.
---

Hare and Hounds is an old French military game, analysed by Édouard Lucas and later in *Winning Ways*. Unlike Hex or Nim, the two sides have different moves, which makes it a [partisan game](wiki:Partisan_game).

## The game always ends

A hound that steps right can never come back, and there are only so many steps to the right on the board. Vertical moves could go on forever, so the rules cap them: ten in a row and the hare wins. With the hounds' moves limited, the whole game is finite, so every position is either a win for the side to move or a loss.

## Solving it completely

A finite game on a small board can be solved by working backwards from every possible ending, a method called [retrograde analysis](wiki:Retrograde_analysis). Doing that here confirms the classic answer: the hounds, moving first, win with best play, and they can do it in at most 23 moves counting both sides. The computer on Expert plays from that solution, so as the hare you can't beat it, and as the hounds it never lets a win slip.

## The hounds' secret: keep the formation

The hounds advance as a wall, never leaving a gap the hare can run through, and they use their vertical moves to wait without stalling for too long. Most hound losses come from moving a hound forward too early, which opens a hole behind the wall.

:::tip
Play the hare against Expert hounds and watch how they never step forward until the hare is boxed in on that side.
:::
