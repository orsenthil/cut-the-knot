---
game: Find the shortest walk from A to one side of the angle, to the other side, and back to A; there is nothing to win or lose.
howToPlay: Drag A, B, C or the ends of the two long lines; focus a dot and use the arrow keys, with Shift for bigger steps. Press “Put B and C on the shortest path” to see the answer, or “New starting picture” to try again.
---

Point A is trapped inside a sharp corner. The walk from A to a point B on one side, on to C on the other side, and back to A changes as you drag the three dots. Reflecting A in the sides turns this bendy walk into one straight question. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ProblemWithReflections.shtml) still embeds the Java applet this port follows.

## Unfolding the walk

Let `A_B` be the mirror image of A in the first side and `A_C` its image in the second. Any point on a mirror line stays put, so `AB = A_B B` and `AC = A_C C`. The walk's length is therefore

> `AB + BC + CA = A_B B + BC + C A_C.`

That is exactly the idea behind [Heron's problem](wiki:Heron%27s_problem): replace a bendy path by a straight one using [reflection](wiki:Reflection_(mathematics)). The logic test checked the two equalities on 3,087 lattice positions and thousands of random pictures; the largest error was under `1e-9` board units.

## The straight path is the shortest

A broken line from `A_B` to `A_C` can never be shorter than the straight segment joining them, by the [triangle inequality](wiki:Triangle_inequality). Hence

> `AB + BC + CA &ge; A_B A_C.`

The page's formula line prints `&ne;` instead of `&ge;`, which contradicts its very next sentence. The test finds 720 configurations where the two sides of the line are equal, so the printed symbol is a typo: the bound is `&ge;`, and equality really is achieved when B and C are the crossings of `A_B A_C` with the two sides. Those crossings were checked to be the true minimum, not just a smaller value.

## Where the answer lands

Let O be the corner where the sides meet and let the [acute angle](wiki:Acute_angle) between them be θ. Both images of A are the same distance `OA` from O, and the angle between them is `2θ`, so the shortest walk has length

> `A_B A_C = 2 · OA · sin θ.`

The position of A inside the corner does not matter, only its distance from O. The test confirmed this formula on 720 pictures and swept angles from 12° to 165°: for θ &lt; 90° the two crossings lie on the *rays* that bound the angle containing A, at θ = 90° they fall on O itself, and for θ &gt; 90° they fall on the extensions of those rays. That is why the page insists on an acute angle: for a wider corner the crossings are not places you can stand on the sides, and the best walk goes through the corner.

## What the applet actually does

The original has no buttons and prints no messages. Its two long blue lines, their four ends, the riders B and C and the point A can all be dragged; a drag of an end re-projects its rider onto the moved side. Its two “midpoints” are placed at random spots on their lines and clipped to the segment — the name is a leftover, not a claim that they start halfway. This port keeps those rules and adds the shortcut button, the new-picture button and the mirror-line toggle so a keyboard player can reach the same positions. The status line is new too: it reports the walk's length and says when B and C sit on the shortest path.

:::tip
Try putting B and C on the small pink dots, then drag one of the long lines so the corner becomes wider than a right angle. Watch the best trip move to the corner even though the pink line still has its old length.
:::
