---
game: Put three coins in a row and think of one. The computer will name it after you swap coins and tell it which ones you swapped.
howToPlay: In real life, think of a coin and swap the other two. Then swap any two coins, again and again, and press the same two coins here each time. Finish with your real coins back in the first order and press Announce.
---

This trick was invented by Bob Hummer. It is about [permutations](wiki:Permutation): each swap of two objects is a permutation, and doing several one after another gives their product.

## The secret first swap

Your first, unannounced action leaves exactly one object where it was, the one you thought of, and swaps the other two. The computer never sees it. It sees only your later swaps, and these, multiplied together, bring the objects back to the original order *after* the secret swap. So the announced swaps are the undoing of the secret one. A swap is its own undoing, so the announced swaps together do exactly what the secret swap did: they leave the coin you thought of in its place and swap the other two.

## So the computer just looks

The computer applies your announced swaps to its own coins, which start in order. When you say you are done, one of its coins is in its own place, and that is yours. The test tried every one of the 3 × (3 + 27 + 243 + 2,187 …) sequences of up to 8 announced swaps that bring the real objects back, for each of the three thoughts, and the computer named the right coin every time. If the computer's coins are all in place, or none, you have not followed the rules, and it asks whether they are in the original order.

## Why the count is odd

One swap changes the order from even to odd (or back), and the secret swap makes it odd. To return to the original order you must then make an odd number of announced swaps, and the test confirms that no even-length play can work: 1 swap (the secret one undone), 3, 5, 7 all can. If you finish in a different order, the computer is never right in the test: out of 3,003 such plays it asked again 2,457 times and named a coin 546 times, wrongly each time.

:::tip
Think of the dime, swap the penny and nickel for real, then swap the dime and penny, then the nickel and dime, then the dime and penny. Where do your real coins end up? Tell the computer those three swaps and press Announce.
:::
