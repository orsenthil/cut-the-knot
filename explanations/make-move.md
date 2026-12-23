---
game: Slide the letter tiles in a four-by-four square until they spell MAKE YOUR MOVE, KID! again.
howToPlay: Click a tile in the same row or column as the empty square, or move the cursor with the arrow keys and press Enter. Press Reset to swap the last two letters and start the challenge.
---

Reset does not mix up the letters: it trades just two of them. Yet the message can be put back. The secret is that the board has two identical O counters, and the two M counters are a trap.

## Reading the board

The sixteen squares hold the letters of the old [Fifteen puzzle](wiki:Fifteen_puzzle), with numbers replaced by letters. Read down the four columns: MAKE, YOUR, MOVE, and KID!, with the empty square at the bottom right. Press a square in the gap's row or column and every tile between them slides one place; the gap ends up where you pressed. Reset first restores the message, then swaps the last two counters, `R` and `E,`, in the second and third columns.

## Counting inversions

Cut the board into columns and lay them one after another, the order in which the letters are printed. Whenever a larger number comes before a smaller one, that pair is an inversion. The ordered board has `0` inversions. After Reset it has `7` (odd). Put the two O counters in the other order and the spelled board also has `7` inversions. Put the two M counters in the other order and it has `15`. The logic test counts every pair, not just these four boards.

## The invariant

On a board four squares wide, a counter that moves across a column boundary jumps over three counters, an odd number, so the inversion count flips; the gap's column changes too. Adding the column number of the gap fixes this: `inversions + gap column` keeps the same [parity](wiki:Parity_(mathematics)) after every slide, an [invariant](wiki:Invariant_(mathematics)) of the puzzle. The ordered board gives `0 + 4 = 4` (even), and the Reset board gives `7 + 4 = 11` (odd), so slides alone cannot reach the ordered board. On the three-by-three version, where each jump crosses two counters, the test walks all `181440` reachable boards and confirms that the count alone divides the boards in two.

## Why two O's are enough

The two O counters carry different numbers, `6` and `10`, but look the same. Trading them changes the inversion count by `7`, not by `1` as the old page loosely says — but an odd change is all that matters, so the spelled board with the O's traded lands in the same class as the Reset board: `7 + 4 = 11`. That is the page's real claim, and it holds: the logic test finds a 16-slide way back. Trading the two M's also gives an odd count, `15`, but the finished test here still refuses it: the letter pattern looks right while the [permutation](wiki:Permutation) of counters is not. The old applet's own finished test went further and could never be true at all: its bytecode demanded counter `10` in two different squares and never asked for the U (`7`). This port uses the test the page describes, accepting either order of the O's.

:::tip
Press Reset, then use only squares in the gap's row or column. Watch the status line name the letters that slid and where the gap went.
:::
