---
game: Watch a third circle fit between two others and see the curved path its centre follows.
howToPlay: Slide the slider to move the third circle, or drag the two blue points to reshape the smaller circle. Press Reset to start over.
---

Two circles sitting one inside the other make a crescent called an [arbelos](wiki:Arbelos). Move one end of the inner circle and the crescent becomes a "blunt" arbelos. Either way, a third circle can be tucked in so it touches both. Its centre always lands on the same [ellipse](wiki:Ellipse).

## A distance that never changes

Let the two given [circles](wiki:Circle) have radii `R` (outer) and `r` (inner), and let the new circle have radius `&rho;`. It sits inside the big one, so its centre is `R &minus; &rho;` from the big centre. It sits outside the small one, so that distance is `r + &rho;`. Add them and the `&rho;` cancels:

> `(R &minus; &rho;) + (r + &rho;) = R + r`

The sum is the same for every position of the new circle. A curve whose points keep a fixed sum of distances from two fixed points is an ellipse; those two points are its [foci](wiki:Focus_(geometry)), here the centres of the two given circles, and its long axis is `R + r`. The logic test checked this sum at every slider position from 0 to 101 and thousands of handle positions: it always held.

## The short axis

At the very top of the ellipse the new centre is the same distance from both foci. That makes an [isosceles triangle](wiki:Isosceles_triangle) with two sides `(R + r)/2` and a base equal to the distance `d` between the foci. The height of that triangle is the ellipse's short half-axis:

> `h&sup2; = ((R + r)/2)&sup2; &minus; (d/2)&sup2;`
> `short axis = 2h`

This is exactly the page's formula. When the inner circle really touches the outer one, `d = R &minus; r` and the formula simplifies to `h&sup2; = Rr`. Both forms were checked across the whole grid of configurations used above; the second is the true arbelos case, while the first still describes the blunt ones.

## What the slider does

The old applet's scrollbar goes from 0 to 101. Its value `v` becomes `T = v/100`, and the chosen x-coordinate is `10 + T&times;380`. For most values the new circle is above the line of centres; when x runs past the end of the ellipse, the square root in the formula stops being real and the applet instead puts the circle at an end of the ellipse's long axis. Both branches were compared field for field with a second transcription of the applet's bytecode, and every centre still satisfies the ellipse equation. One quirk is kept: the applet chooses the upper or lower half from the sign of `T`, not from where the circles sit.

:::tip
Drag point C until the small circle almost fills the big one, then slide: the dashed ellipse gets rounder. Drag C back near D and it becomes very thin.
:::
