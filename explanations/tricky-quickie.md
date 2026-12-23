---
game: Two chains of circles walk around a polygon, one step at each corner. Watch where the second chain ends up.
howToPlay: Drag any corner, or slide the starting point B0 along the last side. Change the number of sides and tick the boxes to show the points.
---

Start with any point B<sub>0</sub> on the last side of a polygon. Draw the [circle](wiki:Circle) with centre A<sub>0</sub> through B<sub>0</sub>; where it meets the next side is B<sub>1</sub>. Draw the circle centred at A<sub>1</sub> through B<sub>1</sub>, and so on all the way round. The first lap ends at a point we call C<sub>0</sub> on the last side; then do a second lap, C<sub>0</sub>, C<sub>1</sub>, ..., and call its end D. The surprise is that what happens next depends only on whether the number of sides is odd or even.

## One step is a fold

Look at one corner. B<sub>i</sub> sits on the side arriving at A<sub>i</sub>, at signed distance `x` from A<sub>i</sub>. The circle centred at A<sub>i</sub> through B<sub>i</sub> meets the next side where a point at distance `|x|` from A<sub>i</sub> along that side would put it, so the next signed distance is `|x| &minus; L`, where `L` is the length of the next side. In words: the distance is folded back at the corner, then shortened by the side you have just crossed. One lap is `n` folds like this; two laps are `2n`.

## Odd sides come home

With an odd number of sides, D = B<sub>0</sub>, every gap B<sub>i</sub>C<sub>i</sub> has the same length, and the [midpoints](wiki:Midpoint) M<sub>i</sub> of those gaps never move, whatever B<sub>0</sub> you pick. The fold explains all three: after an odd number of folds the two laps run in opposite directions, so the second lap exactly retraces the first, backwards. Tick "Show points" and watch the yellow midpoints stay still while B<sub>0</sub> slides. Starting exactly at M<sub>0</sub> folds every gap shut, so B<sub>i</sub> = C<sub>i</sub> for every i.

## Even sides draw a thick ring

With an even number of sides the two laps run the same way, and every gap is the same constant `t` — but now `t` does not depend on B<sub>0</sub> at all, only on the [polygon](wiki:Polygon). The two circles at each corner are then like one circle drawn with a thick pen, and the orange segments you can show are all that thickness. D is generally not B<sub>0</sub>, so the chain can be continued by starting a new pair of laps at D.

## Where the claims need care

These claims need one quiet qualification. The construction picks the nearer of the two crossings, and they hold only while every crossing lands between the corners: slide B<sub>0</sub> towards an end of its side and the chain can step onto an extension of a side, where D need not come home. Inside that regime they all hold: the odd/even return, the equal gaps, the fixed midpoints, and the constant thickness. One more exception: for even n, D is generally not B<sub>0</sub> — but polygons with `t = 0`, such as a square, close exactly, D = B<sub>0</sub>, and the circles at neighbouring corners touch each other.

:::tip
Try 5 sides, show the points, and slide B0 slowly: the yellow midpoints do not move at all. Then switch to 6 sides and drag a corner until the thickness t shrinks to nothing — what shape have you made?
:::
