---
game: "This is a picture, not a game: lines cross a circle in a pattern that links two pairs of points."
howToPlay: Drag the round points, or focus one and use the arrow keys. Tick a box to show names or a hint, or press Reset to start again.
---

Move the six points around the circle and watch what happens to the two yellow K points. The picture is set up so that two pairs of points either both meet or both stay apart. That is not an accident.

## What the picture builds

The centre O is marked. Each of `BB<sub>t</sub>`, `CC<sub>t</sub>` and `M<sub>t</sub>N<sub>t</sub>` goes straight through O, so each is a [diameter](wiki:Diameter) of the [circle](wiki:Circle): its ends are opposite each other. The chords `BA<sub>b</sub>` and `CA<sub>c</sub>` cross the third diameter at M and N. Then `K<sub>b</sub>` is the other point where the line `NB<sub>t</sub>` meets the circle, and `K<sub>c</sub>` comes from `MC<sub>t</sub>`. Dragging either end of `M<sub>t</sub>N<sub>t</sub>` keeps the two ends opposite, just as in the old applet.

## The claim, and why it is true

The page asks us to prove an [if and only if](wiki:Logical_equivalence): `A<sub>b</sub> = A<sub>c</sub>` exactly when `K<sub>b</sub> = K<sub>c</sub>`. Suppose first that the two A points have merged into one point A. Look at the six points `A, B, B<sub>t</sub>, K<sub>b</sub>, C<sub>t</sub>, C` around the circle. In this hexagon, opposite sides meet at N (from `AC` and `B<sub>t</sub>K<sub>b</sub>`), at O (from `BB<sub>t</sub>` and `C<sub>t</sub>C`) and at some point M′ (from `AB` and `K<sub>b</sub>C<sub>t</sub>`).

By [Pascal's theorem](wiki:Pascal%27s_theorem) those three meeting points lie on one line. Two of them, N and O, lie on the diameter `M<sub>t</sub>N<sub>t</sub>`, so M′ lies on that diameter too. But M is where AB crosses that same diameter, so M′ = M. The line `MC<sub>t</sub>` is therefore the line `K<sub>b</sub>C<sub>t</sub>`, which is exactly how `K<sub>c</sub>` was made. Hence `K<sub>c</sub> = K<sub>b</sub>`.

## The other way, and what the checks found

The two roles can be swapped: start from a single K point, rebuild the two lines through it and read off the two A points. The same hexagon argument then forces `A<sub>b</sub> = A<sub>c</sub>`. The logic test does this in both directions on thousands of generated pictures and also compares every computed point with a second, independent transcription of the applet's own method. The claim holds whenever B, C and `M<sub>t</sub>` are distinct points. One caveat: the old applet calls the A points "together" when they are less than one pixel apart, and if B and C are themselves almost on top of each other, the two K points can be under a pixel apart for that trivial reason while the A points are far apart. The exact statement is unaffected.

The old page embeds two copies of the Java applet, one with the names and hints switched off and one with them on; browsers no longer run that plug-in, so the picture here follows the applet's bytecode and the page's written solution. The old "hint" checkbox had an empty drawing method; here it highlights the Pascal hexagon instead. That is the one deliberate change.

:::tip
Try dragging `A<sub>c</sub>` onto `A<sub>b</sub>` with the arrow keys: watch the two yellow K points merge at the same moment.
:::
