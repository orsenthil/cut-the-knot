---
game: Make a ring of symbols in which every short string of symbols shows up exactly once, then slide a window round it to see.
howToPlay: Pick how long the strings are and how many kinds of symbol there are, then drag the slider or press the arrow buttons to move the window round the ring.
---

A lock with a keypad needs a code of 4 digits, and it accepts any 4 digits in a row as soon as you type them. Typing every code one after another takes 40,000 key presses. Is there a shorter way? There is: a string of just 10,003 digits that contains every code. Such a string, bent into a ring, is a *de Bruijn cycle*.

## What the ring promises

Take `n` as the length of the strings and `k` as the number of kinds of symbol (the "radix" on this page). There are `k<sup>n</sup>` strings in all. A [de Bruijn cycle](wiki:De_Bruijn_sequence) has exactly `k<sup>n</sup>` symbols, so every string must appear once, with none to spare and none repeated. The test confirmed this for every size with up to 200,000 symbols, for all radixes from 2 to 15. It also confirmed that every string of `n&minus;1` symbols appears exactly `k` times, once for each symbol that can follow it.

## The greedy rule

The applet writes `n` zeros, then keeps adding the largest symbol that does not make a string of `n` symbols that has already shown up. The page proves it never gets stuck: if it did, the last `n&minus;1` symbols would have appeared `k+1` times, but there are only `k` symbols to follow them and `k` to come before. The test never saw it stuck in any size it ran. It is a [greedy algorithm](wiki:Greedy_algorithm) that happens to be right.

## A path through a graph

Make a [graph](wiki:De_Bruijn_graph) whose points are the strings of `n&minus;1` symbols, with an arrow for each string of `n` symbols, going from its first `n&minus;1` symbols to its last `n&minus;1`. Each point has `k` arrows in and `k` out, so a walk that uses every arrow once exists (an [Euler cycle](wiki:Eulerian_path)). That walk is the ring. The greedy rule is one way of choosing it.

## What the applet shows, and the page says

The cut-the-knot page ends the algorithm by removing the last `n&minus;1` symbols, leaving exactly `k<sup>n</sup>`. The applet does not: it shows `k<sup>n</sup>&nbsp;+&nbsp;n&minus;1` symbols, and the extra `n&minus;1` at the end repeat the start. That is why the window can sit anywhere along the string and still read a whole string. This page keeps what the applet does and draws the ring of `k<sup>n</sup>` symbols as a wheel. Like the applet, it cuts a long string off after 1,000 symbols (with &ldquo;, etc.&rdquo;), and the wheel is drawn only when the ring has at most 96 symbols. The applet's spinner for the length showed 2 while its string was built for 5; here the control and the string always agree, and start at 5.

:::tip
Try 2 symbols and length 4: sixteen symbols hold all sixteen strings of 0s and 1s. Then slide the window once round and watch no string come twice.
:::
