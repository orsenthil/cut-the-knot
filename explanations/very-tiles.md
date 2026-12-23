---
game: Twelve sums each have one number rubbed out. Match every sum with the answer tile that goes in the gap.
howToPlay: Click an answer tile, then the sum it belongs to. To take an answer back, click the sum and then the empty tile. Press Pattern to check your work.
---

Every tile is the answer to exactly one sum. The puzzle checks itself: once all the gaps are filled, a hidden picture on the tiles and a hidden picture on the sums either match or they do not.

## One number is missing

Each problem is an [addition](wiki:Addition) with one number rubbed out. It appears in one of three shapes: `a + b = ?`, `b + ? = a`, or `? + b = a`. The missing number is always a whole number from 1 to 12, and no sum has two different answers. So once you know the two printed numbers, only one tile can be right.

## The same tiles, a new order

The answer tiles stay neatly in order, 1 to 12. The sums are placed in a different order: the applet keeps 21 fixed [permutations](wiki:Permutation) of the twelve places and picks a new one each game, never the one it just used. This is why the sums look scrambled while the answers do not. The logic test compared all 21 shuffles with a second, literal copy of the applet's own shuffle table.

## A pattern that checks itself

In Pattern view each number becomes a six-pointed star. Its colour comes from the number divided by 6 (remainder 1 or 2 is blue, 3 or 4 is green, the rest are red) and its corner comes from the number itself: 1, 3, 5 sit top right; 2, 4, 6 top left; 7, 9, 11 bottom right; 8, 10, 12 bottom left. These twelve stars are all different. The upper row draws the number hidden on each tile; the lower row draws the number in the gap. The pictures agree exactly when each gap holds its own tile's number.

The puzzle's page advises solving the hardest sums first. That works because every sum still has its answer tile available: if the tile you need is gone, an earlier match was wrong. A second transcription of the applet's star-drawing method and of its expression maker agreed with this port on all 21 shuffles and twelve seeds; every wrong match, including every swap of two answers, made the patterns differ. The two pictures would also match before any answers are placed, but the applet only lets you press Pattern once all twelve gaps are filled.

:::tip
Try the shortest sums first. If a needed tile has already been used, look back at an earlier match rather than guessing.
:::
