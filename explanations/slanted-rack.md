---
game: "Bottles are stacked in a rack with leaning sides, and there is nothing to win: find out when the top row comes out flat again."
howToPlay: Change how much the rack leans, how many bottles there are and how big they are, and drag the coloured bottles along the floor.
---

Put `N` equal bottles on the floor of a rack, the outer two against the walls, and pile more on top in layers of `N&minus;1` and `N` by turns. The floor bottles need not be evenly spaced, so the layers above wander. Yet some of them come back into line. For a rack with upright walls this is the *wine rack problem* in Konhauser, Velleman and Wagon&rsquo;s *Which Way Did the Bicycle Go?*: layer `2N&minus;1` is level. Nathan Bowler extended it to two parallel walls leaning at an angle `a` to the floor.

## A chain of rhombi

Two bottles that touch have centres exactly one width apart. So when two bottles rest on one and a fourth rests on those two, the four centres make a [rhombus](wiki:Rhombus), and opposite sides of a rhombus point the same way. Let `b(m,k)` be the `k`th bottle of layer `2m`, and `l(m,k)`, `r(m,k)` the angles from the horizontal of the lines to the two bottles resting on it, on the left and on the right. Then

> `l(m+1,k+1) = l(m,k)` &nbsp; and &nbsp; `r(m+1,k&minus;1) = r(m,k)`

The directions are carried sideways, one place for every two layers.

## Bouncing off a wall

A bottle against a wall sits on a line parallel to the wall, one radius inside it. A rhombus and an [isosceles triangle](wiki:Isosceles_triangle) show that a direction arriving there is [reflected](wiki:Reflection_(mathematics)) in the wall:

> `r(m+1,N&minus;1) = 2a &minus; l(m,N&minus;1)` &nbsp; and &nbsp; `l(m+1,1) = 2a &minus; r(m,1)`

(The original page prints `l(m,N)` in the first of these, but even layers have only `N&minus;1` bottles; it is a slip for `l(m,N&minus;1)`.) Start the count at an imaginary layer 0, the mirror image of layer 2 under the floor layer; there `l(0,k) + r(0,k) = 0` because the floor is level.

## What comes back

After one bounce, `l(N&minus;1,k) = 2a &minus; r(0,N&minus;k)` and likewise for `r`, so their sum is `4a`. That makes the centres of layer `2N&minus;1` [collinear](wiki:Collinearity), on a line at angle `2a`: level when the walls are upright, tilted by twice their lean otherwise. After a second bounce the two reflections cancel, `l(2N&minus;2,k) = l(0,k)` and `r(2N&minus;2,k) = r(0,k)`. So layer `4N&minus;3` is level. In fact more is true than the page says: it is an exact copy of the floor layer, slid parallel to the walls, so the whole pile is [periodic](wiki:Periodic_function). In layer `2N&minus;1` the gaps of the floor appear in reverse order.

## When it fails

The proof needs every bottle to touch exactly what the pattern says: the two bottles under it, or a wall and one bottle, with nothing overlapping. A slanted rack breaks this easily. Our test confirms the claim, to rounding error, on every sampled pile that keeps the pattern, and shows that even upright walls can break it when a gap on the floor is too wide.

The page guesses that the right condition is that bottles touch only their own layer and the layers next to it. That is not enough. Often the pattern would make two bottles of the *same* layer overlap, so one leans on its neighbour instead of on its support, although no bottle touches a layer two away. The page&rsquo;s own picture of the applet, 3 bottles with walls at 82.5&deg;, is such a case: layer 9 looks level but its centres differ in height by about 2.6% of a bottle&rsquo;s width, and layer 5 is slightly bent.

The page also says the applet stops drawing when layers mix. It does so only when a bottle has no place at all. More often it moves a bottle and carries on, sometimes leaving bottles that overlap each other or cross a wall. This version draws the same, marks those layers in red and says so. One change on purpose: here bottles that merely touch never count as overlapping. The original leaves that to rounding error, which at 100% size in an upright rack shrinks or shifts bottles that fit exactly. Dragging also stops at the limit instead of jumping back a few steps.

:::tip
Show the statement with 3 bottles and walls at 84&deg;, then press &minus; three times to reach 82.5&deg; and look closely at the top layer. Back at 84&deg;, set the size to 0% and drag the middle bottle all the way to one side.
:::
