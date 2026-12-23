---
game: This picture shows an old way to cut an angle into three equal parts; the goal is to make the two marked dots meet.
howToPlay: "Drag A, C or E, or focus one and use the arrow keys. Tick \"Show names\" and, once the dots meet, \"Hint\" to see why the split works."
---

An old [trisection](wiki:Angle_trisection) method uses a marked circle instead of just a ruler and compass. The trick is to choose E so that the length EH is twice the length AC; then the small angle at A is exactly one third of the big one. This page describes that construction; there is no score and nothing to lose.

## Build the picture

Drop a line from C straight down to AB; its foot is D. The line through A parallel to CD meets the line through C parallel to AB at F, so ADCF is a rectangle and CE runs parallel to AB. The dashed [circle](wiki:Circle) is centred at E and has radius `2&middot;AC`. Point K lies on the line EA at that radius from E, and G is the midpoint of E and K. H is where AE crosses CD. The picture is finished when K and H are less than one drawing unit apart &mdash; the exact test used by the Java applet.

## Why one third?

Let the big angle at A be `&theta;` and the small one `&phi;`. Because CE is parallel to AB, the angle at E is also `&phi;`. When K reaches H the length EH is `2&middot;AC`, so in the [right triangle](wiki:Right_triangle) CEH the midpoint G of the hypotenuse is `AC` from C, E and H. That makes triangle CGE isosceles with base angles `&phi;`, so the outside angle at G is `2&phi;`; triangle ACG is isosceles too, giving `&theta; = &phi; + 2&phi;`. Tick Hint at a match to see the marks.

## What the page says, and what is true

The old page states plainly: when `EH = 2&middot;AC`, `&ang;BAE = &ang;BAC / 3`. The logic test confirms this for every acute angle it tries (angles under `90&deg;`), to machine precision. It is not true without that restriction: with C to the left of A the angle BAC is obtuse and the same construction gives about `116.6&deg;` and `98.9&deg;`, a ratio near `1.18`, not 3. The current page also says to put G on H, but the code compares K with H; at a match G is still half of EH away from H. The 2006 version of the page called the midpoint G, which agrees with the code. The Java applet is gone from the live page (it now embeds a GeoGebra construction); the original embedded `Hippocrates.class` is confirmed in the 2006 Internet Archive capture. This is a [neusis construction](wiki:Neusis_construction), not a ruler-and-compass one.

:::tip
Try dragging C upward, then use the left and right arrow keys on E (hold Shift for bigger steps) to bring the two coloured dots together again.
:::
