---
game: Pick edges on the picture to grow the cheapest tree, or a round trip through every dot.
howToPlay: Press the edge with the smallest number that is still unmarked. Switch between the two ways to pick, and press Reset to start again.
---

Two very short rules, repeated over and over, can build one of the most useful things in a network. Try to see why the small number you are asked to press is always the right one to press next.

## Always take the cheapest edge

Both methods are [greedy algorithms](wiki:Greedy_algorithm): at every step they take the smallest number still on the board, and never go back to change an earlier choice. The number on an edge is its *weight*; adding up the weights of the edges you marked gives the weight of your picture. The applet sorts the edges from smallest to largest and only lets you press the first unused one (or another edge tied with it).

## Kruskal grows a tree

Kruskal's rule refuses an edge that would close a loop. What is left, once every dot is joined, is a [tree](wiki:Tree_(graph_theory)) that reaches all the dots: a [spanning tree](wiki:Spanning_tree). You can read why in [Kruskal's algorithm](wiki:Kruskal%27s_algorithm): joining two separate pieces by the cheapest possible bridge is never worse than waiting for a dearer one. The page's claim is true. The logic test checked every graph on four and five dots with weights 1, 2 and 3 against a separate minimum-spanning-tree calculation; the totals agreed every time. In this port the six-dot tree weighs `16` and the eighteen-dot tree weighs `125`.

The original applet had a small counting mistake: its counter started at one, so it said "done" with one edge still missing (weight `12` and `113` on those two examples). Here the announcement waits until the tree really reaches every dot.

## Cheapest Link makes a round trip

Here a loop is refused too, *except* for the very last edge, which closes a [Hamilton circuit](wiki:Hamiltonian_cycle) through every dot. A third edge at any dot is also refused, so the walk can keep going without getting stuck at a dot. Both of the applet's own examples work: the small one closes a six-dot circuit of weight `24`, the large one an eighteen-dot circuit of weight `157`.

The page also says this rule finds a circuit "if any exists". That is too strong: greedily taking the cheapest edge can leave you with a path whose last edge is gone. On five dots with edges `0-1:3, 0-3:3, 1-2:2, 2-3:1, 2-4:1, 3-4:1`, the circuit `0-1-2-4-3-0` exists, but the rule stops after four edges. The applet also counted one dot too many in a circuit, so on a four-dot graph it could call a three-dot loop "done"; this port insists on every dot, as the page describes.

:::tip
Try Cheapest link on the six dots first. Then press Kruskal on the same graph: one gives a round trip of weight 24, the other a tree of weight 16.
:::
