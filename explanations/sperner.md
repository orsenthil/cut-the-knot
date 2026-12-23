---
game: Cut a big triangle into small ones with lettered dots, and watch for the shaded triangles that have all three letters A, B and C.
howToPlay: Pick a letter and press inside the triangle or on its side to add a dot, or press a dot to change its letter. On a keyboard, move the cross with the arrow keys (Shift for tiny steps) and press Enter.
---

Call a labelling a *Sperner labelling* when the three big corners carry three different letters and every dot on a side uses the letter of one of that side's two ends. Dots inside may carry anything. [Sperner's lemma](wiki:Sperner's_lemma) says that then some small triangle has all three letters. In fact the number of such complete triangles is odd.

## Doors in the walls

Think of every small triangle as a room, and of every edge with ends A and B as a door. A complete room has exactly one door. Any other room has none or two. So, counting doors room by room, the total is odd exactly when the number of complete rooms is odd. But that total counts each inner door twice, once from each side, and each door in the outer wall once. This is a [parity](wiki:Parity_(mathematics)) argument: the number of complete triangles and the number of AB edges on the outline are both odd or both even, for *every* labelling.

The same idea gives the version on a sphere that the original's Explanation page quotes from James Tanton: with no outer wall at all, the number of ABC triangles is always even. The test confirms it on every labelling of the octahedron and the icosahedron.

## Only one side matters

In a Sperner labelling the side from corner A to corner B is the only side that can hold an AB edge. Walk along it. Let `b` be the number of segments with different ends, `a` the number of segments marked A at both ends, and `c` the number of A dots strictly between the corners. Counting the A ends of all segments in two ways gives

> `2a + b = 2c + 1`

so `b` is odd. Therefore the number of complete triangles is odd, and an odd number is never zero. Break a side rule (turn on a side dot until it gets a dashed ring) or give two big corners the same letter, and the promise is gone: the count may be even, even zero.

## Counting with a sign

Count a complete triangle as `+1` if A, B, C run counterclockwise round it and `&minus;1` if they run clockwise; call the sum the *content*. Walk counterclockwise round the outline and count each AB edge `+1` if you meet A first and `&minus;1` if you meet B first; call that the *index*. The page's Index Lemma says `content = index` for any labelling of a [triangulation](wiki:Triangulation_(topology)), because inner edges are walked once each way and cancel. The test confirms it on every labelling of several triangulations.

## A fixed point, with a missing condition

The Explanation page uses the lemma to prove [Brouwer's fixed point theorem](wiki:Brouwer_fixed-point_theorem): a continuous map of a triangle into itself leaves some point where it was. Each point gets a letter from the direction it moves in: A for east or northeast, B for west or northwest, A or B for due north, and C otherwise. In ever finer triangulations the complete triangles close in on a point that cannot be moving in any direction.

**Correction.** The page asks only that the base be horizontal with the third corner above it, and says this labelling is a Sperner labelling. That needs both angles at the base to be less than a right angle. If the left one is obtuse, a point on the left side can move northwest and be labelled B, which that side does not allow. If it is exactly a right angle, a point on the left side can move due north, so choosing B at random is wrong there. Putting the longest side at the bottom repairs both.

## How this follows the original

As in the original applet, a new dot very close to an edge (within 2 of its units) is treated as lying on that edge, and you may relabel any dot, the big corners included. Three things are added. *Snap to sides* moves a press near a side onto it (untick it for the applet's exact aim), a finger tap near a dot changes that dot, and the status line says whether the side rules hold. One flaw is repaired: in a very thin corner the applet's edge rule could leave triangles lying on top of each other, or a dot joined to nothing, so there the rule is applied to fewer edges.

:::tip
Try to get rid of every shaded triangle while keeping the side rules. Then give one side dot a forbidden letter and try again.
:::
