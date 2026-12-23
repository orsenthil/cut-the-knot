---
game: Put a coin on a dot by dragging from a dot next to it. Try to fill every dot but one.
howToPlay: Drag from a dot to a neighbour, or tap a dot and then tap a neighbour. The numbers change the star.
---

The same N dots are drawn twice: once as a star, once as a plain loop. The coins show what the two pictures have in common, and the aim is to fill every dot but one.

## The star and the thread

Dot k of the star sits at angle `k &middot; Q &middot; 360/N` degrees, so each edge marches Q steps around the circle. Walking the edges visits the dots `0, Q, 2Q, ...` modulo N, and that walk comes back to 0 after `N/g` steps, where `g` is the [greatest common divisor](wiki:Greatest_common_divisor) of N and Q. So the picture is really g polygons of N/g vertices each: N = 8, Q = 3 is the single [star polygon](wiki:Star_polygon) {8/3}, while N = 8, Q = 2 is two squares. The page says exactly this, and the logic test confirms it for every N from 3 to 17 and Q from 1 to 16. When g = 1 the thread is one loop; numbering the dots in the order the thread meets them turns the star into the plain N-gon on the right. Q = 1 is the regular polygon, as the page also says.

## Coins on a loop

Each drag starts on an empty dot and puts a coin on one of its two neighbours. A dot with coins on both sides can never get one: a coin would have to arrive from a neighbour, and both are full. So the last empty dot is always stuck, N−1 is the most coins possible, and the page's &ldquo;place 7 coins (N−1 in general)&rdquo; is exactly that. The test checks, for every N, that N−1 coins are reachable and N coins never are. In the loop picture the coins and the one gap are the same thing: a move slides a coin into the gap, and a gap with coins on both sides is a dead end.

## The two good moves

After the first coin the coins can be kept in a single block. From a block of k coins, with 1 &le; k &le; N−2, exactly two moves keep it a single block: extend it at either end by dragging from the empty dot just beyond it. Every other move drops a coin inside the gap and splits the empty stretch in two, which can block the game early: for N = 4, coins on opposite dots are stuck at 2. The page's strategy (&ldquo;just one stretch of empty nodes and just one stretch of filled nodes&rdquo;) and its &ldquo;exactly two correct moves&rdquo; are confirmed for every N and every block. The applet's eyes are a different signal: they go wide exactly when no two coins touch, which is harmless but unrelated to the N−1 goal.

## What the test checks, and what changed

The logic test transcribes the applet's own methods a second time from the bytecode &mdash; gcd, `Reciprocal()`, both clamp branches of `mousePressed`, `reset()`'s two-circle layout, `GeoSDoub.Dist` and `NearestPoint`, `GetEndPoint()` and `CheckFinished()` &mdash; and compares them with the port for all N and Q, four board sizes and a grid of cursor positions. The edge choice is the [Pythagorean](wiki:Pythagorean_theorem) one the page describes: the distance to the line through the start and each neighbour, used only after the cursor has left the start. The applet's ranges (N 3..17, Q 1..16) and its coupling (Q at most N−1; raising Q can raise N) are kept, and changing either clears the coins as `reset()` did. The changes are presentation only: N and Q are steppers instead of numbers clicked near their centre lines; when N and Q share a factor the star is drawn faintly with an explanation instead of being blank; number labels sit next to their own dots (the applet's right-hand labels were at `k&middot;R`, a leftover); and the drag distances are in the page's units.

:::tip
Try N = 8, Q = 3 with Show the loop on. Put down a coin, then keep extending the block from its two ends until seven are down. Then put one inside the gap and watch the game get stuck.
:::
