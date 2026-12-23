---
game: Watch one unbroken line visit every small square of a grid, then turn it into a maze; there is nothing to win or lose.
howToPlay: Click the picture or press Next refinement to make the grid finer. Choose Peano or one of the three Wunderlich curves, and switch the blue line and the maze on or off.
---

A line can be drawn so that it passes through every point of a square. No single finite drawing can do that, but the drawings here get finer without end. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Peano.shtml) still embeds the Java applet this port follows.

## Nine copies, eight joins

At level 1 a single S visits the nine squares of a `3 by 3` grid. For the next level, the applet puts a copy of that S in each of the nine small squares, turns some copies over, and joins them with eight single steps. Level `n` therefore visits `9ⁿ` cells of side `3⁻ⁿ`. A cell takes `9⁻ⁿ = (3⁻ⁿ)²` of the time interval, exactly the scaling the page states for the [Peano curve](wiki:Peano_curve). The logic test confirms `9ⁿ - 1` steps and a grid side of `3ⁿ` at every level. Finite stages never cross themselves; only the limiting [space-filling curve](wiki:Space-filling_curve) does.

## Reading the applet's string

The Java applet stores a curve as a word of digits: `0` down, `1` right, `2` up, `3` left. Its first word is `22100122`. To grow it, the applet reflects the word left-right or up-down, rotates its digits, and lays nine copies in a row with the eight joining steps written between them. This is the [self-similar](wiki:Self-similarity) rule: the same small S appears at every scale. The test transcribed all four assembly methods a second time and compared the words for every author and level 1 to 5; all 20 agree with the original bytecode, and every cell of every grid up to `243 by 243` is visited exactly once.

## Switch-back, meander and maze

Wunderlich's first two curves and Peano's are *switch-back*: they end in the corner diagonally opposite the start. The third is *meandering*: it ends in the same bottom row on the far side. The test checks that distinction at all five levels. The page says the meandering type has just two curves, mirror images in the `(0,0)-(1,1)` diagonal; the test confirms the mirror of Wunderlich 3 is a different full curve that the applet does not show, but that classification comes from Sagan's book rather than from this one applet. Maze mode draws the grid in ink and cuts a gap wherever the line crosses it, closing the two open ends; that is the maze you see.

## How many curves?

The page counts curves by nine binary choices: `2⁹ = 512` words. Of these `2 · 2⁴ = 32` read the same backwards, so `512 - 32 = 480` form mirror pairs; that gives `480/2 + 32 = 272` curves apart from central symmetry. The test enumerates all 512 words to confirm every number — the page's garbled "2 4 2 = 32" means `2 · 2⁴`. Two small changes here: the applet's canvas is `550 by 600` pixels while this board is `500 by 500` units, yet both yield the same five levels; and the Reset button and arrow keys are page conveniences the Java panel did not have.

:::tip
Try Wunderlich 3 with the maze on, then step to level 5 and look for the long snaking corridors.
:::
