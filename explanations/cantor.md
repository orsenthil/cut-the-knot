---
game: This shows a tent and the marks an orbit leaves behind; there is no winning or losing.
howToPlay: Drag the blue spot on the peak, or use the slider, to change the number a. Press Iterate or One step to watch where the marks land.
---

The marks in the picture are not random dots. They slowly pile up on a set that has no length at all, yet has just as many points as the whole number line. The article behind this applet tells that story by cutting an interval into thirds; the applet tells it with a tent.

## Cut out the middle third

Start with the interval `[0, 1]`. Split it into three equal pieces and throw away the open middle one, `(1/3, 2/3)`. Do the same to each piece that is left, and keep going. At step `p` you remove `2^(p-1)` gaps and `2^p` closed pieces remain, with total length `(2/3)^p`. That length goes to zero, but the pieces never disappear. What survives is the [Cantor set](wiki:Cantor_set). The logic test checked the counts and the length formula for steps 1 through 10, including the first gaps `(1/9, 2/9)` and `(7/9, 8/9)`.

## Read the digits

Write numbers in [ternary](wiki:Ternary_numeral_system), using only the digits 0, 1 and 2. The first gap is exactly the numbers whose first digit is 1; the next gaps are those whose second digit is 1, and so on. A number survives exactly when its digits are all 0 or 2 — with one wrinkle: `1/3 = 0.1₃ = 0.0222…₃`, and we agree to write the second form. This puts `1/4 = 0.020202…₃`, `3/4` and `1/13 = 0.002002…₃` in the set. It also has no isolated points: however closely you look at one of its points, there are always others nearby. The test confirmed these digits and memberships. One sentence on the article is too strong, though: it says 1/3 is the *only* other point whose first digit can be 1, but `2/3 = 0.1222…₃` is another.

## The staircase

Now turn every surviving ternary digit into a binary one: 0 stays 0 and 2 becomes 1. That gives the [Cantor function](wiki:Cantor_function). Both ends of the first gap get the same value: `f(1/3) = 0.0111…₂ = 1/2 = f(2/3)`. The same happens at every gap, so we can fill each gap in with that constant value. The result climbs from 0 to 1 while being flat on gaps whose total length is exactly 1 — a function that grows without ever rising on any of those intervals. The test checked the constant value on every gap through step 6.

## Why the tent draws the set

The tent line is the map `T(x) = a·x` up to `x = 1/2` and `a·(1−x)` after it. Going backwards asks where a value could have come from: the two answers are `y/a` and `(a−y)/a`, and the applet picks one at random each time. At the opening value `a = 3` these are the two "keep a ternary digit 0 or 2" moves, so the marks crowd onto the Cantor set. In the original applet the peak can only be dragged to `a &lt; 2`; the slider here also returns to the opening `a = 3`, and One step lets you advance without waiting. For `a = 3` the test followed 200 backwards steps from several starts and every value stayed in `[0, 1]`.

:::tip
Try a = 3, press Iterate, then slide a below 1 — notice how the marks stop hugging the Cantor set and begin to wander.
:::
